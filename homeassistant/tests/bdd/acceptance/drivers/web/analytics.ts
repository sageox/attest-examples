import type { JsonObject, VerbContext, WebAction } from '@sageox/attest';

import { capture, press, read, target, until, waitFor } from './home.js';
import { downloadStarted, downloadedFiles, watchDownloads } from './logs.js';
import { pressFound } from './settings.js';
import { appears, openPage } from './settings-home.js';

// Settings > System > Analytics (/config/analytics): what this installation
// shares with the Home Assistant project. Four switches in one ha-analytics
// component, each saved the moment it flips (no Save button):
//   base         "Basic analytics"
//   usage        "Usage"            turning it on also turns base on
//   statistics   "Statistical data" turning it on also turns base on
//   diagnostics  "Diagnostics"
// Turning base off turns usage and statistics off with it.
//
// Turning base on schedules the first upload 15 minutes later (core
// analytics.async_schedule); turning it off cancels that. Scenarios here turn
// it back off long before then, so a test install never reports itself.

const PAGE = '/config/analytics';
const PANEL = 'ha-analytics';
const SWITCH_TEXT = { base: 'Basic analytics', usage: 'Usage', statistics: 'Statistical data', diagnostics: 'Diagnostics' } as const;
type Preference = keyof typeof SWITCH_TEXT;

interface Switches {
  [key: string]: boolean | null;
  base: boolean | null;
  usage: boolean | null;
  statistics: boolean | null;
  diagnostics: boolean | null;
}

// The switches as drawn, by their `name`; null while the page has not drawn
// one (loading). `done` once every switch is drawn and enabled, i.e. HA has
// loaded the saved preferences into them.
const SWITCHES = `(ha) => {
  const byName = {};
  const panel = ha.deepAll('${PANEL}')[0];
  for (const s of panel ? ha.deepAll('ha-switch', panel) : []) {
    if (!ha.visible(s)) continue;
    byName[s.getAttribute('name')] = { checked: s.checked === true, disabled: s.disabled === true };
  }
  const names = ['base', 'usage', 'statistics', 'diagnostics'];
  const out = {};
  for (const n of names) out[n] = byName[n] ? byName[n].checked : null;
  const loaded = names.every((n) => byName[n]) && !byName.base.disabled;
  return { done: loaded, ...out };
}`;

async function readSwitches(ctx: VerbContext, label: string, condition: string | null = null): Promise<{ satisfied: boolean; switches: Switches | null }> {
  // `condition` is page-side source over the switch states that must also hold.
  const project = condition === null ? SWITCHES : `(ha) => { const s = (${SWITCHES})(ha); return { ...s, done: s.done && (${condition})(s) }; }`;
  const seen = await until<Switches & { done: boolean }>(ctx, project, label, 10_000);
  return { satisfied: seen.satisfied, switches: seen.data };
}

async function openAnalytics(ctx: VerbContext): Promise<Switches | null> {
  await openPage(ctx, PAGE, 'Open Settings > System > Analytics');
  await waitFor(ctx, target('ha-switch', { text: SWITCH_TEXT.base, within: PANEL }), 'Wait for the analytics switches');
  return (await readSwitches(ctx, 'Read the analytics switches')).switches;
}

/** Flip one switch with a real click and wait until it shows the wanted position. */
async function flip(ctx: VerbContext, preference: Preference, on: boolean): Promise<Switches | null> {
  await press(ctx, target('ha-switch', { text: SWITCH_TEXT[preference], within: PANEL }), `Turn "${SWITCH_TEXT[preference]}" ${on ? 'on' : 'off'}`);
  const after = await readSwitches(ctx, `Wait for "${SWITCH_TEXT[preference]}" to show ${on ? 'on' : 'off'}`, `(s) => s.${preference} === ${on}`);
  await capture(ctx, `"${SWITCH_TEXT[preference]}" ${on ? 'on' : 'off'}`);
  return after.switches;
}

// The "Device database" card (Labs preview "Device database", analytics
// `snapshots`): its own switch and download button sit in
// ha-config-analytics's shadow root, beside the ha-analytics switches.
const CONFIG = 'ha-config-analytics';
const DEVICE_DATABASE_SWITCH = `(ha) => ha.deepAll('ha-switch').find((s) => ha.visible(s) && s.getRootNode().host && s.getRootNode().host.localName === '${CONFIG}') ?? null`;

/** The device database switch as drawn: null when its card is not shown (preview off). */
async function deviceDatabaseSwitch(ctx: VerbContext, label: string, want: boolean | null = null): Promise<boolean | null> {
  const seen = await until<{ checked: boolean | null }>(
    ctx,
    `(ha) => { const s = (${DEVICE_DATABASE_SWITCH})(ha); const checked = s ? s.checked === true : null; return { done: checked !== null && (${JSON.stringify(want)} === null || checked === ${JSON.stringify(want)}), checked }; }`,
    label,
    15_000,
  );
  return seen.data?.checked ?? null;
}

/** Navigate the session browser itself (a downloaded file), outside Home Assistant. */
async function gotoLocal(ctx: VerbContext, url: string, label: string): Promise<boolean> {
  const action: WebAction = { executor: 'web', kind: 'goto', payload: { path: url, timeoutMs: 15_000, label } };
  return (await ctx.dispatch(action)).status === 'completed';
}

/** What Chromium's own downloads page lists: each download's name, where it was saved, and how it ended. */
interface DownloadItem extends JsonObject {
  name: string;
  path: string;
  state: string;
}

async function chromeDownloads(ctx: VerbContext): Promise<DownloadItem[]> {
  if (!(await gotoLocal(ctx, 'chrome://downloads/', 'Open the browser\'s downloads'))) return [];
  const seen = await until<{ items: DownloadItem[] }>(
    ctx,
    `() => {
      const manager = document.querySelector('downloads-manager');
      const items = manager && manager.shadowRoot ? [...manager.shadowRoot.querySelectorAll('downloads-item')] : [];
      const text = (v) => (typeof v === 'string' ? v : v && typeof v.path === 'string' ? v.path : v && typeof v.url === 'string' ? v.url : '');
      const list = items.map((i) => ({ name: text(i.data && i.data.fileName), path: text(i.data && i.data.filePath), state: String(i.data ? i.data.state : '') }));
      return { done: !!manager && list.every((x) => x.state !== '0' && x.state !== 'IN_PROGRESS'), items: list };
    }`,
    'Read the browser\'s downloads',
    15_000,
  );
  await capture(ctx, 'The browser\'s downloads');
  return seen.data?.items ?? [];
}

/**
 * The text of each file the session's browser downloaded whose name matches
 * `pattern`, read by opening it in the browser (Chromium shows a text or JSON
 * file as plain text). Where a file lands depends on the page: a download from
 * the instance the browser treats as secure completes under its own name, one
 * held as insecure stays under Chromium's in-progress name in /tmp (logs.ts).
 * Chromium's downloads page says which; /tmp is the fallback. Leaves the
 * browser on the last file opened; the next step navigates back.
 */
export async function readDownloads(ctx: VerbContext, pattern: RegExp): Promise<string[]> {
  const paths = (await chromeDownloads(ctx)).filter((item) => pattern.test(item.name) && item.path !== '').map((item) => item.path);
  if (paths.length === 0) {
    const { dir, files } = await downloadedFiles(ctx, pattern);
    if (dir) paths.push(...files.map((file) => `${dir}${file.name}`));
  }
  const texts: string[] = [];
  for (const path of paths) {
    if (!(await gotoLocal(ctx, `file://${path.split('/').map(encodeURIComponent).join('/')}`, `Open the download ${path}`))) continue;
    const { text } = await read<{ text: string }>(ctx, '() => ({ text: document.body ? document.body.innerText : "" })', `Read ${path}`);
    texts.push(text);
  }
  return texts;
}

// What the device database download is saved as: its name, or Chromium's
// in-progress name for a plain-HTTP download (see logs.ts).
const DEVICE_INFO_FILE = /^(\.org\.chromium\.Chromium\.\w+|analytics_devices.*\.json)$/;

const allOff = (s: Switches | null) => !!s && s.base === false && s.usage === false && s.statistics === false && s.diagnostics === false;

export const verbs = {
  // The device database card's switch off. Turning its Labs preview on opts
  // in (core analytics: the preview's update saves snapshots: true), so this
  // is the step that keeps Jordan from sharing while looking.
  async stopDeviceDatabase(ctx: VerbContext) {
    await openAnalytics(ctx);
    const now = await deviceDatabaseSwitch(ctx, 'Wait for the device database card');
    if (now === null) throw new Error('No device database card: the "Device database" preview in Labs must be on');
    if (now) await pressFound(ctx, DEVICE_DATABASE_SWITCH, 'Turn off sharing with the device database');
    // A fresh load shows what Home Assistant saved, not only the flipped switch.
    await openAnalytics(ctx);
    const saved = await deviceDatabaseSwitch(ctx, 'Read the saved device database switch', false);
    await capture(ctx, 'Device database sharing off');
    return { wasOn: now === true, off: saved === false };
  },

  // The card's download button (2026.11 labels it "Preview device
  // analytics"): Home Assistant signs /api/analytics/devices and hands it to
  // the browser as a download (analytics_devices.json).
  async downloadDeviceInfo(ctx: VerbContext) {
    await openAnalytics(ctx);
    const button = target('ha-button', { textIncludes: 'Preview device analytics', within: CONFIG });
    if (!(await appears(ctx, button, 'Wait for Preview device analytics', 15_000))) throw new Error('No "Preview device analytics": the device database card is not shown');
    // The version this file should name, read before leaving Home Assistant.
    const { version } = await read<{ version: string | null }>(ctx, `() => { const hass = document.querySelector('home-assistant').hass; return { version: hass && hass.config ? hass.config.version : null }; }`, 'Note the Home Assistant version');
    ctx.state.set('haVersion', version ?? '');
    const before = await watchDownloads(ctx);
    await press(ctx, button, 'Press Preview device analytics');
    const name = await downloadStarted(ctx, before, 'Wait for the download to start');
    return { started: name !== null, name };
  },

  // The saved file is the device database payload (core analytics
  // async_devices_payload): {"version": "home-assistant:<n>", "home_assistant":
  // <running version>, "integrations": {<domain>: {devices, entities}}}.
  async deviceInfoShown(ctx: VerbContext) {
    const version = String(ctx.state.get('haVersion') ?? '');
    const texts = await readDownloads(ctx, DEVICE_INFO_FILE);
    type Payload = { version?: unknown; home_assistant?: unknown; integrations?: unknown };
    let parsed: Payload | null = null;
    for (const text of texts) {
      try {
        const candidate = JSON.parse(text) as Payload | null;
        if (candidate && typeof candidate.version === 'string' && candidate.version.startsWith('home-assistant:')) parsed = candidate;
      } catch {
        // Not this file: another download of the session.
      }
    }
    await capture(ctx, 'The downloaded device info');
    const payload = !!parsed && typeof parsed.integrations === 'object' && parsed.integrations !== null;
    return {
      files: texts.length,
      payload,
      sameVersion: payload && version !== '' && parsed?.home_assistant === version,
      version: typeof parsed?.home_assistant === 'string' ? parsed.home_assistant : null,
      integrations: payload ? Object.keys(parsed?.integrations as object) : [],
    };
  },

  // A fresh load of Analytics: the four switches, and the device database's
  // when its card is shown.
  async nothingShared(ctx: VerbContext) {
    const switches = await openAnalytics(ctx);
    const deviceDatabase = await deviceDatabaseSwitch(ctx, 'Read the device database switch');
    await capture(ctx, 'Analytics after looking');
    return { allOff: allOff(switches), deviceDatabaseOff: deviceDatabase !== true, switches, deviceDatabase };
  },

  // Given: every analytics switch off, turning off whatever an earlier run left on.
  async ensureSharingOff(ctx: VerbContext) {
    let switches = await openAnalytics(ctx);
    if (switches?.base) switches = await flip(ctx, 'base', false);
    if (switches?.diagnostics) switches = await flip(ctx, 'diagnostics', false);
    return { allOff: allOff(switches), switches };
  },

  // "Usage": its own switch; HA turns Basic analytics on with it.
  async turnUsageOn(ctx: VerbContext) {
    const switches = await flip(ctx, 'usage', true);
    return { usage: switches?.usage === true, base: switches?.base === true };
  },

  // Everything off again: Basic analytics off takes Usage and Statistical data
  // with it; Diagnostics is separate.
  async turnSharingOff(ctx: VerbContext) {
    let switches = await flip(ctx, 'base', false);
    if (switches?.diagnostics) switches = await flip(ctx, 'diagnostics', false);
    return { allOff: allOff(switches), switches };
  },

  // What the page shows now, without navigating (so it can follow a reload).
  async sharingShown(ctx: VerbContext) {
    const seen = await readSwitches(ctx, 'Read the analytics switches');
    await capture(ctx, 'The analytics switches');
    return { loaded: seen.satisfied, usage: seen.switches?.usage === true, base: seen.switches?.base === true, allOff: allOff(seen.switches) };
  },

  // A fresh load of the Analytics page: what HA saved, e.g. after a restart.
  async sharingSaved(ctx: VerbContext) {
    const switches = await openAnalytics(ctx);
    await capture(ctx, 'The analytics switches, freshly loaded');
    return { loaded: switches !== null, usage: switches?.usage === true, base: switches?.base === true, allOff: allOff(switches) };
  },
};

export const verbsMeta = {
  stopDeviceDatabase: { title: 'Stop sharing with the device database' },
  downloadDeviceInfo: { title: 'Download the device info' },
  deviceInfoShown: { title: 'Read the downloaded device info' },
  nothingShared: { title: 'Check nothing is shared' },
  ensureSharingOff: { title: 'Make sure analytics sharing is off' },
  turnUsageOn: { title: 'Turn on sharing of usage statistics' },
  turnSharingOff: { title: 'Turn analytics sharing off' },
  sharingShown: { title: 'Read the analytics switches on screen' },
  sharingSaved: { title: 'Read the saved analytics switches' },
};
