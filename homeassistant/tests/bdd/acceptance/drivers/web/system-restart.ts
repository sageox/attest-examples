import type { VerbContext } from '@sageox/attest';

import { capture, goto, observe, press, read, target, until, waitFor } from './home.js';
import { appears } from './login.js';
import { DEEP_TEXT, deleteConfigEntry, placeConfigFile, removeDownloader, setUpDownloader, startAddingIntegration } from './tools.js';

// Settings > System > the power icon > Restart Home Assistant. Unlike the
// shared "Home Assistant restarts" step, this one is about the restart
// itself, so it records what the person saw on the way: the "Connection
// lost. Reconnecting…" notice, and whether the frontend's own failure screen
// ("Unable to connect to Home Assistant.") ever appeared.

const SYSTEM = 'ha-config-system-navigation';

// What the frontend shows while it waits for Home Assistant, polled. The
// toast is HA's disconnect notice (shown 1 s after the socket drops); the
// init page error is what a failed reload of the app draws instead of HA.
const SCREEN = `(ha) => {
  const root = document.querySelector('home-assistant');
  const hass = root ? root.hass : undefined;
  const toast = ha.deepAll('ha-toast').some((t) => ha.deepAll('span.message', t).some((m) => ha.visible(m) && /^Connection lost/.test(ha.text(m))));
  const initError = ha.deepAll('ha-init-page').some((p) => ha.visible(p) && /Unable to connect to Home Assistant/.test(p.shadowRoot ? p.shadowRoot.textContent || '' : ''));
  const connected = !!(hass && hass.connected);
  const running = !!(hass && hass.config && hass.config.state === 'RUNNING');
  const shell = ha.deepAll('home-assistant-main').some(ha.visible);
  // HA's own notice once it is back in safe mode (an alert titled "Safe mode"):
  // an open dialog-box (its host draws nothing itself, its buttons do) whose
  // text, nested a few shadow roots deep, says so.
  const deep = (n) => n.nodeType === 3 ? n.textContent : (n.nodeType === 1 || n.nodeType === 11) ? (n.shadowRoot ? deep(n.shadowRoot) : '') + ' ' + [...n.childNodes].map(deep).join(' ') : '';
  const safeModeNotice = ha.deepAll('dialog-box').some((d) => ha.deepAll('ha-button', d).some(ha.visible) && /running in safe mode/.test(deep(d)));
  const safeMode = !!(hass && hass.config && hass.config.safe_mode);
  return { toast, initError, connected, running, shell, safeModeNotice, safeMode, usable: connected && running && !!(hass && hass.user) && shell, disconnected: !connected };
}`;

interface Screen {
  [key: string]: boolean;
  toast: boolean;
  initError: boolean;
  connected: boolean;
  running: boolean;
  shell: boolean;
  usable: boolean;
  disconnected: boolean;
  safeModeNotice: boolean;
  safeMode: boolean;
}

interface Seen {
  [key: string]: boolean;
  wentAway: boolean;
  toldReconnecting: boolean;
  cameBack: boolean;
  initErrorEver: boolean;
  safeModeNotice: boolean;
}

function seen(ctx: VerbContext): Seen {
  const value = ctx.state.get('restartSeen');
  if (typeof value !== 'string') throw new Error('No restart recorded yet: an earlier step must restart Home Assistant from the system menu');
  return JSON.parse(value) as Seen;
}

/**
 * Settings > System > the power icon, then `choice` in the restart dialog
 * (under "More options" when `moreOptions`), then its confirmation. Watches
 * Home Assistant go away and come back, recording what the person saw on the
 * way, as `restartSeen` for the checks that follow.
 */
async function restartWith(ctx: VerbContext, choice: string, moreOptions: boolean): Promise<Seen> {
  await goto(ctx, '/config/system', 'Open Settings > System');
  // In safe mode every page load opens HA's "Safe mode" notice over the page.
  await dismissSafeModeNotice(ctx);
  const power = target('button[aria-label="Restart Home Assistant"]', { within: SYSTEM });
  await waitFor(ctx, power, 'Wait for the restart control', 20_000);
  await press(ctx, power, 'Press the restart (power) icon');
  if (moreOptions) {
    const more = target('ha-expansion-panel', { textIncludes: 'More options', within: 'dialog-restart' });
    await waitFor(ctx, more, 'Wait for the restart options');
    await press(ctx, more, 'Open More options');
  }
  const option = target('ha-list-item-button', { text: choice, within: 'dialog-restart' });
  await waitFor(ctx, option, `Wait for "${choice}"`);
  await press(ctx, option, `Choose ${choice}`);
  const confirm = target('ha-button[slot="primaryAction"]', { text: 'Restart', within: 'dialog-box' });
  await waitFor(ctx, confirm, 'Wait for the restart confirmation');
  await press(ctx, confirm, 'Confirm the restart');
  // Shutdown begins within milliseconds; 30 s leaves room for a loaded host.
  const gone = await until<Screen>(ctx, `(ha) => { const s = (${SCREEN})(ha); return { ...s, done: s.disconnected }; }`, 'Wait for Home Assistant to go away', 30_000, ['toast', 'initError']);
  // Sticky across the whole wait: the notice appears 1 s after the drop and
  // clears on reconnect. A demo boot is ~5 s idle; 180 s matches the
  // first-boot budget for a host running many instances.
  const back = await until<Screen>(
    ctx,
    `(ha) => { const s = (${SCREEN})(ha); return { ...s, done: s.usable }; }`,
    'Wait for Home Assistant to come back',
    180_000,
    ['toast', 'initError', 'safeModeNotice'],
  );
  // The safe-mode notice opens a moment after reconnecting, once the frontend
  // has Home Assistant's new configuration.
  const notice = back.satisfied && choice.includes('safe mode')
    ? await until<Screen>(ctx, `(ha) => { const s = (${SCREEN})(ha); return { ...s, done: s.safeModeNotice }; }`, 'Look for the safe mode notice', 15_000, ['safeModeNotice'])
    : null;
  await capture(ctx, 'Home Assistant is back');
  const result: Seen = {
    wentAway: gone.satisfied,
    toldReconnecting: gone.ever.toast === true || back.ever.toast === true,
    cameBack: back.satisfied,
    initErrorEver: gone.ever.initError === true || back.ever.initError === true,
    safeModeNotice: back.ever.safeModeNotice === true || notice?.ever.safeModeNotice === true,
  };
  ctx.state.set('restartSeen', JSON.stringify(result));
  return result;
}

/** Whether Home Assistant runs in safe mode, as it reports over REST (/api/config); `want` is waited for briefly. */
async function safeModeReported(ctx: VerbContext, want: boolean): Promise<boolean> {
  const seen = await observe<{ safeMode: boolean }>(ctx, '/api/config', `(c) => ({ done: c.safe_mode === ${want}, safeMode: c.safe_mode === true })`, 'Is Home Assistant in safe mode?', 15_000);
  return seen.data?.safeMode === true;
}

/** Close HA's "Safe mode" notice if it is showing (it opens on every page load in safe mode). */
async function dismissSafeModeNotice(ctx: VerbContext): Promise<boolean> {
  const { safeMode } = await read<{ safeMode: boolean }>(ctx, `() => { const r = document.querySelector('home-assistant'); return { safeMode: !!(r && r.hass && r.hass.config && r.hass.config.safe_mode) }; }`, 'Is Home Assistant in safe mode?');
  if (!safeMode) return false;
  const ok = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
  if (!(await appears(ctx, ok, 'Wait for the safe mode notice', 10_000))) return false;
  await press(ctx, ok, 'Close the safe mode notice');
  await until(ctx, `(ha) => ({ done: !ha.deepAll('dialog-box').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for the notice to close', 10_000);
  return true;
}

// --- The broken custom integration (synthetic test data) --------------------
//
// "Broken example" (domain bdd_broken_example) is three files in
// custom_components that the Downloader integration saves from the corpus
// (fixtures/blueprints/custom-broken-example-*.yaml): its setup always raises,
// so Home Assistant reports it failed every time it starts. Deleting it from
// Settings runs its own clean-up, which removes its folder, so nothing is left
// in the configuration directory.

const BROKEN_NAME = 'Broken example';
const BROKEN_DOMAIN = 'bdd_broken_example';
const BROKEN_FILES: readonly (readonly [string, string])[] = [
  ['custom-broken-example-manifest', 'manifest.json'],
  ['custom-broken-example-init', '__init__.py'],
  ['custom-broken-example-config-flow', 'config_flow.py'],
];
const FLOW = 'dialog-data-entry-flow';
const ENTRY_STATES = ['Failed to set up', 'Not loaded', 'Loaded', 'Failed setup, will retry', 'Initializing'];

function brokenIntegration(name: string | undefined): string {
  if (name !== BROKEN_NAME) throw new Error(`The corpus has one broken custom integration, "${BROKEN_NAME}", not "${String(name)}"`);
  return name;
}

/** Its entry on Settings > Integrations > Broken example, as shown: present, and the state it reads. */
async function brokenEntry(ctx: VerbContext, waitForState: string | null): Promise<{ present: boolean; state: string | null }> {
  await goto(ctx, `/config/integrations/integration/${BROKEN_DOMAIN}`, `Open the ${BROKEN_NAME} integration`);
  await dismissSafeModeNotice(ctx);
  const seen = await until<{ present: boolean; state: string | null }>(
    ctx,
    `(ha) => {
      const rows = ha.deepAll('ha-config-entry-row').filter(ha.visible);
      const row = rows.find((r) => (${DEEP_TEXT})(r).includes(${JSON.stringify(BROKEN_NAME)}));
      const text = row ? (${DEEP_TEXT})(row) : '';
      const state = ${JSON.stringify(ENTRY_STATES)}.find((s) => text.includes(s)) || null;
      return { done: ${waitForState ? `state === ${JSON.stringify(waitForState)}` : '!!row'}, present: !!row, state };
    }`,
    `Read the ${BROKEN_NAME} entry`,
    15_000,
  );
  await capture(ctx, `${BROKEN_NAME} on Integrations`);
  return { present: seen.data?.present === true, state: seen.data?.state ?? null };
}

export const verbs = {
  async restartFromMenu(ctx: VerbContext): Promise<Seen> {
    return restartWith(ctx, 'Restart Home Assistant', false);
  },

  async restartInSafeMode(ctx: VerbContext): Promise<Seen> {
    return restartWith(ctx, 'Restart Home Assistant in safe mode', true);
  },

  // Any restart leaves safe mode; this one is the person's way out of it.
  async restartToLeaveSafeMode(ctx: VerbContext): Promise<Seen & { safeModeAfter: boolean }> {
    const seen = await restartWith(ctx, 'Restart Home Assistant', false);
    return { ...seen, safeModeAfter: await safeModeReported(ctx, false) };
  },

  // Install the three files and restart, so Home Assistant finds the
  // integration. Two steps of one Given (see the business action): each is
  // one verb call, and both together outlast a call's time budget on a
  // loaded host.
  async installBrokenCustomIntegration(ctx: VerbContext, body?: { name?: string }) {
    brokenIntegration(body?.name);
    const downloader = await setUpDownloader(ctx);
    let placed = 0;
    for (const [fixture, file] of BROKEN_FILES) {
      if ((await placeConfigFile(ctx, fixture, `custom_components/${BROKEN_DOMAIN}/${file}`)).placed) placed += 1;
    }
    // Its job is done; the restart below finishes removing it.
    const downloaderRemoved = await removeDownloader(ctx);
    const found = await restartWith(ctx, 'Restart Home Assistant', false);
    return { downloader: downloader.ready, placed, downloaderRemoved, restarted: found.cameBack };
  },

  // Settings > Add integration > Broken example, then a restart: it fails on
  // that start, and Integrations says so.
  async addBrokenCustomIntegration(ctx: VerbContext, body?: { name?: string }) {
    brokenIntegration(body?.name);
    await startAddingIntegration(ctx, BROKEN_NAME);
    // It asks nothing: HA creates the entry straight away. An entry a stopped
    // run left behind makes HA answer "already configured" instead.
    const outcome = await until<{ created: boolean; aborted: boolean }>(
      ctx,
      `(ha) => {
        const flow = ha.deepAll('${FLOW}')[0];
        const created = !!flow && ha.deepAll('step-flow-create-entry').some(ha.visible);
        const aborted = !!flow && ha.deepAll('step-flow-abort').some(ha.visible);
        return { done: created || aborted, created, aborted };
      }`,
      `Wait for ${BROKEN_NAME} to be added`,
      20_000,
    );
    await capture(ctx, `${BROKEN_NAME} added`);
    if (outcome.satisfied) await press(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Close the setup dialog');
    const failsOnStart = await restartWith(ctx, 'Restart Home Assistant', false);
    const entry = await brokenEntry(ctx, 'Failed to set up');
    return {
      added: outcome.data?.created === true || outcome.data?.aborted === true,
      restarted: failsOnStart.cameBack,
      failing: entry.state === 'Failed to set up',
    };
  },

  async toldSafeMode(ctx: VerbContext): Promise<{ notice: boolean; safeMode: boolean }> {
    const restart = seen(ctx);
    const now = restart.safeModeNotice ? null : await until<Screen>(ctx, `(ha) => { const s = (${SCREEN})(ha); return { ...s, done: s.safeModeNotice }; }`, 'Look for the safe mode notice', 10_000);
    const safeMode = await safeModeReported(ctx, true);
    await capture(ctx, 'Running in safe mode');
    return { notice: restart.safeModeNotice || now?.satisfied === true, safeMode };
  },

  async brokenNotRunning(ctx: VerbContext, body?: { name?: string }): Promise<{ present: boolean; state: string | null; notLoaded: boolean }> {
    brokenIntegration(body?.name);
    const entry = await brokenEntry(ctx, 'Not loaded');
    return { ...entry, notLoaded: entry.state === 'Not loaded' };
  },

  // Settings > Integrations > Broken example > the entry's menu > Delete.
  async deleteBrokenCustomIntegration(ctx: VerbContext, body?: { name?: string }): Promise<{ confirmed: boolean }> {
    brokenIntegration(body?.name);
    await dismissSafeModeNotice(ctx);
    return { confirmed: await deleteConfigEntry(ctx, BROKEN_DOMAIN, BROKEN_NAME) };
  },

  async brokenGone(ctx: VerbContext, body?: { name?: string }): Promise<{ gone: boolean }> {
    brokenIntegration(body?.name);
    await goto(ctx, '/config/integrations/dashboard', 'Open Integrations');
    await waitFor(ctx, target('ha-button', { text: 'Add integration', within: 'ha-config-integrations-dashboard' }), 'Wait for Integrations', 20_000);
    const seen = await until(
      ctx,
      `(ha) => {
        const cards = ha.deepAll('ha-integration-card').filter(ha.visible);
        const text = cards.map((c) => (${DEEP_TEXT})(c)).join(' ');
        return { done: cards.length > 0 && !text.includes(${JSON.stringify(BROKEN_NAME)}) };
      }`,
      `Check ${BROKEN_NAME} is not on Integrations`,
      10_000,
    );
    await capture(ctx, 'Integrations');
    return { gone: seen.satisfied };
  },

  async notInSafeMode(ctx: VerbContext): Promise<{ safeMode: boolean }> {
    const safeMode = await safeModeReported(ctx, false);
    await capture(ctx, 'Home Assistant');
    return { safeMode };
  },

  async toldReconnecting(ctx: VerbContext): Promise<{ toldReconnecting: boolean; wentAway: boolean }> {
    const restart = seen(ctx);
    return { toldReconnecting: restart.toldReconnecting, wentAway: restart.wentAway };
  },

  // Back on a working page: the app drew itself, connected to a running HA,
  // and its own failure screen never showed at any point during the restart.
  async workingPage(ctx: VerbContext): Promise<{ usable: boolean; initErrorEver: boolean; initErrorNow: boolean }> {
    const restart = seen(ctx);
    const now = await until<Screen>(ctx, `(ha) => { const s = (${SCREEN})(ha); return { ...s, done: s.usable }; }`, 'Check the page works', 10_000, ['initError']);
    await capture(ctx, 'The page after the restart');
    return { usable: now.satisfied, initErrorEver: restart.initErrorEver || now.ever.initError === true, initErrorNow: now.data?.initError === true };
  },

  async reconnectingGone(ctx: VerbContext): Promise<{ gone: boolean }> {
    const now = await until<Screen>(ctx, `(ha) => { const s = (${SCREEN})(ha); return { ...s, done: !s.toast }; }`, 'Wait for the reconnecting notice to clear', 10_000);
    await capture(ctx, 'No reconnecting notice');
    return { gone: now.satisfied };
  },
};

export const verbsMeta = {
  restartFromMenu: { title: 'Restart Home Assistant from the system menu' },
  restartInSafeMode: { title: 'Restart Home Assistant in safe mode' },
  restartToLeaveSafeMode: { title: 'Restart Home Assistant to leave safe mode' },
  installBrokenCustomIntegration: { title: 'Install the broken custom integration' },
  addBrokenCustomIntegration: { title: 'Add the broken custom integration' },
  toldSafeMode: { title: 'Check Home Assistant said it is in safe mode' },
  brokenNotRunning: { title: 'Check the broken custom integration is not running' },
  deleteBrokenCustomIntegration: { title: 'Delete the broken custom integration' },
  brokenGone: { title: 'Check the broken custom integration is gone' },
  notInSafeMode: { title: 'Check Home Assistant is out of safe mode' },
  toldReconnecting: { title: 'Check the reconnecting notice appeared' },
  workingPage: { title: 'Check the page works after the restart' },
  reconnectingGone: { title: 'Check the reconnecting notice cleared' },
};
