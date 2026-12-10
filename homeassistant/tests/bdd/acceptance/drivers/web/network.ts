import type { JsonObject, VerbContext, WebAction } from '@sageox/attest';

import { capture, observe, origin, originAtPort, press, read, target, type, until, verbs as home, waitFor } from './home.js';
import { appears, need, openPage, remembered } from './settings-home.js';

// Settings > System > Network (/config/network). Three cards, each with its
// own Save:
//   ha-config-url-form    "Home Assistant URL": the addresses for use outside
//                         and inside the home (core config; saves in place)
//   ha-config-http-form   "HTTP server": port, SSL, reverse proxy, ... Saving
//                         restarts Home Assistant, which then asks for the new
//                         settings to be confirmed, or reverts them by itself
//                         after a few minutes (dialog-http-pending-config).
//   ha-config-network     "Network adapter": which adapters integrations use
//                         (saved in place; applies after a restart)
//
// Everything here belongs to the whole installation, so each scenario is
// @restart (it runs alone) and puts what it changed back.

const PAGE = '/config/network';
const URL_FORM = 'ha-config-url-form';
const HTTP_FORM = 'ha-config-http-form';
const ADAPTERS = 'ha-config-network';
const PENDING = 'dialog-http-pending-config';

// The frontend is usable: connected to a running HA, a user, the shell drawn.
const USABLE = `(ha) => {
  const root = document.querySelector('home-assistant');
  const hass = root ? root.hass : undefined;
  const connected = !!(hass && hass.connected);
  const running = !!(hass && hass.config && hass.config.state === 'RUNNING');
  const shell = ha.deepAll('home-assistant-main').some(ha.visible);
  return { done: connected && running && !!(hass && hass.user) && shell, connected, running, shell, path: location.pathname };
}`;

async function openNetwork(ctx: VerbContext): Promise<void> {
  const here = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Note the page');
  if (here.path !== PAGE) await openPage(ctx, PAGE, 'Open Settings > System > Network');
  await waitFor(ctx, target('ha-button', { text: 'Save', within: URL_FORM }), 'Wait for the network settings');
}

// --- Home Assistant URL ------------------------------------------------------

interface Urls extends JsonObject {
  internal: string | null;
  external: string | null;
}

async function savedUrls(ctx: VerbContext, condition: string, label: string) {
  const seen = await observe<Urls & { done: boolean }>(
    ctx,
    '/api/config',
    `(c) => { const v = { internal: c.internal_url ?? null, external: c.external_url ?? null }; return { ...v, done: (${condition})(v) }; }`,
    label,
  );
  return { satisfied: seen.satisfied, urls: seen.data };
}

/** The two address fields as the URL card draws them (values, not masked text). */
const URL_FIELDS = `(ha) => {
  const form = ha.deepAll('${URL_FORM}')[0];
  const field = (name) => { const host = form ? ha.deepAll('ha-input-copy[data-name="' + name + '"]', form)[0] : null; const input = host ? ha.deepAll('input', host).find(ha.visible) : null; return input ? input.value : null; };
  const auto = form ? ha.deepAll('ha-switch', form).find((s) => ha.visible(s)) : null;
  return { done: !!form && field('internal_url') !== null, internal: field('internal_url'), external: field('external_url'), automatic: auto ? auto.checked === true : null };
}`;

async function saveUrls(ctx: VerbContext): Promise<void> {
  await press(ctx, target('ha-button', { text: 'Save', within: URL_FORM }), 'Save the addresses');
}

/** Turn the "Automatic" local address on or off, by its switch, if it is not already. */
async function setAutomatic(ctx: VerbContext, on: boolean): Promise<void> {
  const fields = await until<{ automatic: boolean | null }>(ctx, URL_FIELDS, 'Read the address settings', 10_000);
  if (fields.data?.automatic === on) return;
  await press(ctx, target('ha-switch', { within: URL_FORM }), `Turn the automatic local address ${on ? 'on' : 'off'}`);
}

// --- HTTP server -------------------------------------------------------------

/** Open one collapsed section of the HTTP server card ("Reverse proxy", ...). */
async function openSection(ctx: VerbContext, title: string): Promise<void> {
  const open = await read<{ expanded: boolean }>(
    ctx,
    `(ha) => { const form = ha.deepAll('${HTTP_FORM}')[0]; const panel = form ? ha.deepAll('ha-expansion-panel', form).find((p) => ha.text(p).startsWith(${JSON.stringify(title)})) : null; return { expanded: !!panel && panel.hasAttribute('expanded') }; }`,
    `Is "${title}" open?`,
  );
  // Collapsed, the panel is only its header, so its middle is the header.
  if (!open.expanded) await press(ctx, target('ha-expansion-panel', { textIncludes: title, within: HTTP_FORM }), `Open "${title}"`);
}

/** The trusted proxies listed in the open "Reverse proxy" section, and X-Forwarded-For. */
const PROXY_FIELDS = `(ha) => {
  const form = ha.deepAll('${HTTP_FORM}')[0];
  const multi = form ? ha.deepAll('ha-input-multi', form)[0] : null;
  const proxies = multi ? ha.deepAll('input', multi).filter(ha.visible).map((i) => i.value) : [];
  const xff = form ? ha.deepAll('ha-switch', form).find((s) => ha.visible(s) && ha.text(s).includes('Trust X-Forwarded-For')) : null;
  return { done: !!multi && !!xff, proxies, forwardedFor: xff ? xff.checked === true : null };
}`;

async function readProxies(ctx: VerbContext): Promise<{ proxies: string[]; forwardedFor: boolean | null }> {
  await openSection(ctx, 'Reverse proxy');
  const seen = await until<{ proxies: string[]; forwardedFor: boolean | null }>(ctx, PROXY_FIELDS, 'Read the reverse proxy settings', 10_000);
  return { proxies: seen.data?.proxies ?? [], forwardedFor: seen.data?.forwardedFor ?? null };
}

/**
 * Save the HTTP server card the way a person does: Save, then "Save and
 * restart". Home Assistant goes down and comes back; the frontend reconnects.
 */
async function saveAndRestart(ctx: VerbContext): Promise<{ wentAway: boolean; cameBack: boolean }> {
  await press(ctx, target('ha-button', { text: 'Save', within: HTTP_FORM }), 'Save the HTTP server settings');
  const confirm = target('ha-button', { text: 'Save and restart', within: 'dialog-box' });
  await waitFor(ctx, confirm, 'Wait for "Restart required"');
  await press(ctx, confirm, 'Save and restart');
  // Same budgets as home.restart: shutdown starts within milliseconds; a demo
  // boot takes seconds, 180 s covers a host running many instances.
  const gone = await until(ctx, `() => { const root = document.querySelector('home-assistant'); return { done: !!(root && root.hass && root.hass.connected === false) }; }`, 'Wait for Home Assistant to go away', 30_000);
  const back = await until(ctx, USABLE, 'Wait for Home Assistant to come back', 180_000);
  await capture(ctx, 'Home Assistant is back');
  return { wentAway: gone.satisfied, cameBack: back.satisfied };
}

// --- Web server port ---------------------------------------------------------

/**
 * Load `url` and report whether Home Assistant answered with a page of its own
 * (its sign-in form or its app). A port nothing listens on is an answer too:
 * Chromium's error page, so `false`.
 */
async function answers(ctx: VerbContext, url: string, label: string): Promise<boolean> {
  const action: WebAction = { executor: 'web', kind: 'goto', payload: { path: `${url}/`, timeoutMs: 15_000, label } };
  const outcome = await ctx.dispatch(action);
  if (outcome.status !== 'completed') return false;
  const seen = await until(ctx, `(ha) => ({ done: ha.deepAll('input[name="username"], home-assistant-main').some(ha.visible) })`, `${label}: wait for Home Assistant`, 10_000);
  return seen.satisfied;
}

/**
 * Keep trying `url` until Home Assistant answers there, the way a person
 * retries the address while it restarts, within `budgetMs`. Each attempt is
 * bounded; nothing sleeps.
 */
async function answersWithin(ctx: VerbContext, url: string, budgetMs: number, label: string): Promise<{ answered: boolean; attempts: number }> {
  const deadline = Date.now() + budgetMs;
  let attempts = 0;
  while (Date.now() < deadline) {
    attempts += 1;
    if (await answers(ctx, url, `${label} (attempt ${attempts})`)) return { answered: true, attempts };
  }
  return { answered: false, attempts };
}

async function changePort(ctx: VerbContext, port: string): Promise<{ wentAway: boolean }> {
  if (!ctx.state.get('networkHomeOrigin')) ctx.state.set('networkHomeOrigin', origin(ctx));
  await openNetwork(ctx);
  await type(ctx, target('input[type="number"]', { within: HTTP_FORM }), port, `Type the port ${port}`);
  await press(ctx, target('ha-button', { text: 'Save', within: HTTP_FORM }), 'Save the HTTP server settings');
  const confirm = target('ha-button', { text: 'Save and restart', within: 'dialog-box' });
  await waitFor(ctx, confirm, 'Wait for "Restart required"');
  await press(ctx, confirm, 'Save and restart');
  const gone = await until(ctx, `() => { const root = document.querySelector('home-assistant'); return { done: !!(root && root.hass && root.hass.connected === false) }; }`, 'Wait for Home Assistant to go away', 30_000);
  await capture(ctx, 'Home Assistant restarting on the new port');
  return { wentAway: gone.satisfied };
}

// --- Network adapters --------------------------------------------------------

/** The adapter checkboxes as drawn: "Autoconfigure" and one per adapter. */
const ADAPTER_FIELDS = `(ha) => {
  const card = ha.deepAll('${ADAPTERS}')[0];
  const boxes = card ? ha.deepAll('ha-checkbox', card).filter(ha.visible) : [];
  const auto = boxes.find((b) => ha.text(b).startsWith('Autoconfigure'));
  const adapters = boxes.filter((b) => b !== auto && b.id).map((b) => ({ name: b.id, checked: b.checked === true }));
  return { done: !!auto, autoconfigure: auto ? auto.checked === true : null, adapters };
}`;

interface AdapterState {
  autoconfigure: boolean | null;
  adapters: { name: string; checked: boolean }[];
}

async function readAdapters(ctx: VerbContext, label: string): Promise<AdapterState> {
  const seen = await until<AdapterState & JsonObject>(ctx, ADAPTER_FIELDS, label, 10_000);
  return { autoconfigure: seen.data?.autoconfigure ?? null, adapters: seen.data?.adapters ?? [] };
}

export const verbs = {
  // "Local network": the Automatic switch off, then the address typed.
  async setInternalUrl(ctx: VerbContext, body?: { url?: string }) {
    const { url } = need('setInternalUrl', body, 'url');
    await openNetwork(ctx);
    await setAutomatic(ctx, false);
    await type(ctx, target('input', { within: `ha-input-copy[data-name="internal_url"]` }), url, `Type "${url}" as the address inside the home`);
    await saveUrls(ctx);
    ctx.state.set('networkInternal', url);
    const after = await savedUrls(ctx, `(v) => v.internal === ${JSON.stringify(url)}`, 'Wait for Home Assistant to save the address');
    return { url, saved: after.satisfied };
  },

  // "Internet": the address typed.
  async setExternalUrl(ctx: VerbContext, body?: { url?: string }) {
    const { url } = need('setExternalUrl', body, 'url');
    await openNetwork(ctx);
    await type(ctx, target('input', { within: `ha-input-copy[data-name="external_url"]` }), url, `Type "${url}" as the address outside the home`);
    await saveUrls(ctx);
    ctx.state.set('networkExternal', url);
    const after = await savedUrls(ctx, `(v) => v.external === ${JSON.stringify(url)}`, 'Wait for Home Assistant to save the address');
    return { url, saved: after.satisfied };
  },

  // Both fields as drawn. `fresh` reloads the page first (after a restart).
  async urlsShown(ctx: VerbContext, body?: { fresh?: boolean }) {
    const internal = remembered(ctx, 'networkInternal', 'address inside the home');
    const external = remembered(ctx, 'networkExternal', 'address outside the home');
    if (body?.fresh) await openPage(ctx, PAGE, 'Open Settings > System > Network');
    const seen = await until<{ internal: string | null; external: string | null }>(
      ctx,
      `(ha) => { const v = (${URL_FIELDS})(ha); return { ...v, done: v.internal === ${JSON.stringify(internal)} && v.external === ${JSON.stringify(external)} }; }`,
      'Read the addresses',
      10_000,
    );
    await capture(ctx, 'The addresses');
    return { internalShown: seen.data?.internal === internal, externalShown: seen.data?.external === external, shown: seen.data };
  },

  // Back to how the fixture starts: no address outside, the local one automatic.
  async clearUrls(ctx: VerbContext) {
    await openNetwork(ctx);
    await type(ctx, target('input', { within: `ha-input-copy[data-name="external_url"]` }), '', 'Clear the address outside the home');
    await setAutomatic(ctx, true);
    await saveUrls(ctx);
    const after = await savedUrls(ctx, '(v) => v.internal === null && v.external === null', 'Wait for both addresses to be cleared');
    await capture(ctx, 'The addresses cleared');
    return { cleared: after.satisfied };
  },

  // Reverse proxy: trusting a proxy needs X-Forwarded-For trusted too (core
  // http validates the two together), so both are set, then saved.
  async addTrustedProxy(ctx: VerbContext, body?: { proxy?: string }) {
    const { proxy } = need('addTrustedProxy', body, 'proxy');
    await openNetwork(ctx);
    const before = await readProxies(ctx);
    if (before.proxies.length) throw new Error(`Trusted proxies are already set (${before.proxies.join(', ')}); this step adds the first one`);
    if (!before.forwardedFor) await press(ctx, target('ha-switch', { textIncludes: 'Trust X-Forwarded-For', within: HTTP_FORM }), 'Trust X-Forwarded-For');
    await press(ctx, target('ha-button', { textIncludes: 'Trusted proxies', within: HTTP_FORM }), 'Add a trusted proxy');
    await type(ctx, target('input', { within: 'ha-input-multi' }), proxy, `Type "${proxy}"`);
    const restarted = await saveAndRestart(ctx);
    return { proxy, ...restarted };
  },

  async removeTrustedProxy(ctx: VerbContext, body?: { proxy?: string }) {
    const { proxy } = need('removeTrustedProxy', body, 'proxy');
    await openNetwork(ctx);
    const before = await readProxies(ctx);
    if (before.proxies.length !== 1 || !before.proxies[0].startsWith(`${proxy}/`) && before.proxies[0] !== proxy) {
      throw new Error(`Expected only "${proxy}" listed, found: ${before.proxies.join(', ') || 'none'}`);
    }
    await press(ctx, target('ha-icon-button', { within: 'ha-input-multi' }), `Remove "${proxy}"`);
    // Nothing is behind a proxy any more, so stop trusting the header too:
    // the setting goes back to how the fixture started.
    if (before.forwardedFor) await press(ctx, target('ha-switch', { textIncludes: 'Trust X-Forwarded-For', within: HTTP_FORM }), 'Stop trusting X-Forwarded-For');
    const restarted = await saveAndRestart(ctx);
    return { proxy, ...restarted };
  },

  // After an HTTP restart Home Assistant asks to keep the new settings.
  async confirmHttp(ctx: VerbContext) {
    const confirm = target('ha-button', { text: 'Confirm', within: PENDING });
    const asked = await appears(ctx, confirm, 'Wait for "Confirm new HTTP server configuration"', 30_000);
    if (!asked) return { asked, confirmed: false };
    await capture(ctx, 'Home Assistant asks to keep the new settings');
    await press(ctx, confirm, 'Confirm the new settings');
    const closed = await until(ctx, `(ha) => { const dialog = ha.deepAll('${PENDING}')[0]; return { done: !dialog || !ha.deepAll('ha-button', dialog).some((b) => ha.visible(b) && ha.text(b) === 'Confirm') }; }`, 'Wait for the question to close', 15_000);
    await capture(ctx, 'The new settings kept');
    return { asked, confirmed: closed.satisfied };
  },

  // The trusted proxies listed now (read on the page it is on, e.g. after a reload).
  async proxyListed(ctx: VerbContext, body?: { proxy?: string }) {
    const { proxy } = need('proxyListed', body, 'proxy');
    await openNetwork(ctx);
    const seen = await readProxies(ctx);
    await capture(ctx, 'The reverse proxy settings');
    // HA stores a single address as a one-address network and shows it that
    // way: "192.0.2.10" comes back as "192.0.2.10/32".
    const same = (listed: string) => listed === proxy || listed === `${proxy}/32` || listed === `${proxy}/128`;
    return { proxy, listed: seen.proxies.some(same), proxies: seen.proxies, forwardedFor: seen.forwardedFor };
  },

  // HTTP server: the port, Save, "Save and restart". Home Assistant restarts
  // listening there, so this page (on the old port) loses it for good.
  async changePort(ctx: VerbContext, body?: { port?: string }) {
    const { port } = need('changePort', body, 'port');
    const result = await changePort(ctx, port);
    return { port, ...result };
  },

  // Open the address at the new port, once Home Assistant is up there, and
  // sign in as the owner. Later steps of the scenario use this address.
  async signInOnPort(ctx: VerbContext, body?: { port?: string }) {
    const { port } = need('signInOnPort', body, 'port');
    // The fixture forwards 8196 to a host port of its own per project
    // (scripts/ha.sh HA_PORT_ALT); home.ts knows which, so never build it here.
    const url = await originAtPort(ctx, port);
    // A restart takes seconds; 180 s matches home.restart's budget for a busy host.
    const up = await answersWithin(ctx, url, 180_000, `Open Home Assistant on port ${port}`);
    if (!up.answered) return { port, reachable: false, signedIn: false, invalidRequest: false };
    ctx.state.set('haOrigin', url);
    // This browser may still hold a session for this address from earlier in
    // the scenario; then Home Assistant opens straight onto the dashboard.
    const form = await read<{ shown: boolean }>(ctx, `(ha) => ({ shown: ha.deepAll('input[name="username"]').some(ha.visible) })`, 'Is Home Assistant asking to sign in?');
    const signed = form.shown
      ? await home.signIn(ctx, { as: 'owner' })
      : { signedIn: (await until(ctx, USABLE, 'Wait for the dashboard', 30_000)).satisfied };
    // Any "invalid request" message on the sign-in page is reported.
    const invalid = await read<{ shown: boolean }>(ctx, `(ha) => ({ shown: ha.deepAll('ha-alert, .error').some((el) => ha.visible(el) && /invalid/i.test(ha.text(el))) })`, 'Look for an invalid-request message');
    return { port, reachable: true, signedIn: signed.signedIn, invalidRequest: invalid.shown };
  },

  // From outside, nothing answers on a port only the container itself has.
  async cannotReachPort(ctx: VerbContext, body?: { port?: string }) {
    const { port } = need('cannotReachPort', body, 'port');
    const reached = await answers(ctx, await originAtPort(ctx, port), `Try Home Assistant on port ${port}`);
    await capture(ctx, `Nothing on port ${port}`);
    return { port, unreachable: !reached };
  },

  // Unconfirmed HTTP settings are reverted by Home Assistant itself (five
  // minutes after the restart), which restarts again on the previous port.
  async revertedTo(ctx: VerbContext, body?: { port?: string }) {
    const { port } = need('revertedTo', body, 'port');
    // Five minutes to the revert, plus its restart, plus slack for a busy host.
    const back = await answersWithin(ctx, await originAtPort(ctx, port), 9 * 60_000, `Wait for Home Assistant back on port ${port}`);
    await capture(ctx, `Home Assistant on port ${port} again`);
    return { port, reverted: back.answered, attempts: back.attempts };
  },

  // The port set back to how the fixture runs, saved and confirmed on the
  // fixture's own address again.
  async restorePort(ctx: VerbContext, body?: { port?: string }) {
    const { port } = need('restorePort', body, 'port');
    const home0 = ctx.state.get('networkHomeOrigin') as string | undefined;
    if (!home0) throw new Error('No earlier step changed the port');
    await changePort(ctx, port);
    ctx.state.set('haOrigin', home0);
    const up = await answersWithin(ctx, home0, 180_000, 'Open Home Assistant on its usual address');
    if (!up.answered) return { port, restored: false, confirmed: false };
    const login = await read<{ form: boolean }>(ctx, `(ha) => ({ form: ha.deepAll('input[name="username"]').some(ha.visible) })`, 'Signed in?');
    if (login.form) await home.signIn(ctx, { as: 'owner' });
    const confirmed = await verbs.confirmHttp(ctx);
    const usable = await until(ctx, USABLE, 'Wait for Home Assistant', 30_000);
    return { port, restored: usable.satisfied, confirmed: confirmed.confirmed };
  },

  // Network adapter: "Autoconfigure" off, then only the named adapter ticked.
  async pickOnlyAdapter(ctx: VerbContext, body?: { adapter?: string }) {
    const { adapter } = need('pickOnlyAdapter', body, 'adapter');
    await openNetwork(ctx);
    let state = await readAdapters(ctx, 'Read the network adapters');
    if (state.autoconfigure) {
      await press(ctx, target('ha-checkbox', { textIncludes: 'Autoconfigure', within: ADAPTERS }), 'Stop choosing adapters automatically');
      state = await readAdapters(ctx, 'Read the adapters offered');
    }
    for (const offered of state.adapters) {
      if ((offered.name === adapter) !== offered.checked) {
        await press(ctx, target(`ha-checkbox#${offered.name}`, { within: ADAPTERS }), `${offered.name === adapter ? 'Choose' : 'Leave out'} ${offered.name}`);
      }
    }
    state = await readAdapters(ctx, 'Read the adapters chosen');
    await press(ctx, target('ha-button', { text: 'Save', within: ADAPTERS }), 'Save the adapters');
    await capture(ctx, 'The adapters saved');
    const only = state.autoconfigure === false && state.adapters.filter((a) => a.checked).map((a) => a.name).join(',') === adapter;
    return { adapter, onlyChosen: only, offered: state.adapters.map((a) => a.name) };
  },

  // A fresh load of the Network page: which adapters it shows chosen.
  async adaptersShown(ctx: VerbContext, body?: { adapter?: string }) {
    const { adapter } = need('adaptersShown', body, 'adapter');
    await openPage(ctx, PAGE, 'Open Settings > System > Network');
    const state = await readAdapters(ctx, 'Read the adapters chosen');
    await capture(ctx, 'The network adapters');
    const chosen = state.adapters.filter((a) => a.checked).map((a) => a.name);
    return { adapter, autoconfigure: state.autoconfigure, onlyChosen: state.autoconfigure === false && chosen.join(',') === adapter, chosen };
  },

  async autoconfigureAdapters(ctx: VerbContext) {
    await openNetwork(ctx);
    let state = await readAdapters(ctx, 'Read the network adapters');
    if (!state.autoconfigure) {
      await press(ctx, target('ha-checkbox', { textIncludes: 'Autoconfigure', within: ADAPTERS }), 'Choose adapters automatically again');
      state = await readAdapters(ctx, 'Read the network adapters');
    }
    await press(ctx, target('ha-button', { text: 'Save', within: ADAPTERS }), 'Save the adapters');
    // A fresh load proves the choice was saved, not just ticked.
    await openPage(ctx, PAGE, 'Open Settings > System > Network again');
    state = await readAdapters(ctx, 'Read the saved choice');
    await capture(ctx, 'Adapters chosen automatically');
    return { autoconfigure: state.autoconfigure === true };
  },

  // The frontend is connected to a running Home Assistant, on any page.
  async reachable(ctx: VerbContext) {
    await openPage(ctx, PAGE, 'Open Settings > System > Network');
    const back = await until(ctx, USABLE, 'Wait for Home Assistant to answer', 30_000);
    return { reachable: back.satisfied };
  },
};

export const verbsMeta = {
  changePort: { title: 'Change the web server port and save' },
  signInOnPort: { title: 'Sign in on the new port' },
  cannotReachPort: { title: 'Try the new port from outside' },
  revertedTo: { title: 'Wait for Home Assistant to revert the port' },
  restorePort: { title: 'Put the web server port back' },
  setInternalUrl: { title: 'Set the address for use inside the home' },
  setExternalUrl: { title: 'Set the address for use outside the home' },
  urlsShown: { title: 'Read the addresses shown' },
  clearUrls: { title: 'Put the addresses back' },
  addTrustedProxy: { title: 'Add a trusted proxy and save' },
  removeTrustedProxy: { title: 'Remove the trusted proxy and save' },
  confirmHttp: { title: 'Confirm the new web server settings' },
  proxyListed: { title: 'Read the trusted proxies' },
  pickOnlyAdapter: { title: 'Choose only one network adapter' },
  adaptersShown: { title: 'Read the chosen network adapters' },
  autoconfigureAdapters: { title: 'Choose network adapters automatically again' },
  reachable: { title: 'Check Home Assistant answers' },
};
