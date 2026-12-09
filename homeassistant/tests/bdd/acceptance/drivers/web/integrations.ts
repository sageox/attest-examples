import type { JsonObject, VerbContext } from '@sageox/attest';

import { readDownloads } from './analytics.js';
import { capture, goto, observe, press, read, target, type, until, waitFor } from './home.js';
import { downloadStarted, watchDownloads } from './logs.js';
import { verbs as mqtt } from './mqtt.js';
import { TEXT, TEXT_INPUT, dialogClosed, iconButton, present, pressFound, remembered, required, unique } from './settings.js';

// Settings > Devices & services > Integrations. Scenarios add their own
// Local calendar entries (one calendar each, named with a per-run tag), so
// concurrent scenarios never disable or delete each other's.

const FLOW = 'dialog-data-entry-flow';

/** REST-side source: is this state the Workday sensor (its attributes list the workdays)? */
const WORKDAY_SENSOR = `((s) => s.entity_id.startsWith('binary_sensor.') && Array.isArray(s.attributes.workdays))`;

function workdayOnly(integration: string): void {
  if (integration !== 'Workday') throw new Error(`options scenarios drive Workday only, not "${integration}"`);
}

/** Finder source: a day's chip in the open flow form, or null. */
function dayChip(day: string): string {
  return `(ha) => { const flow = ha.deepAll('${'dialog-data-entry-flow'}')[0]; return flow ? ha.deepAll('ha-input-chip', flow).find((c) => ha.visible(c) && c.label === ${JSON.stringify(day)}) ?? null : null; }`;
}

/** Workday's key for a weekday: "Friday" -> "fri". */
function dayKey(day: string): string {
  return day.slice(0, 3).toLowerCase();
}

/** The scenario's Workday entry > Configure: its options form. */
async function openWorkdayOptions(ctx: VerbContext): Promise<void> {
  const title = String(ctx.state.get('workdayEntry') ?? '');
  if (!title) throw new Error('no Workday entry recorded: set it up first');
  await goto(ctx, '/config/integrations/integration/workday', 'Open the Workday integration');
  await waitFor(ctx, target('ha-config-entry-row', { textIncludes: title, within: 'ha-config-integration-page' }), `Find ${title}`, 15_000);
  await pressFound(
    ctx,
    `(ha) => {
      const row = ha.deepAll('ha-config-entry-row').find((r) => ha.visible(r) && (${TEXT})(r).includes(${JSON.stringify(title)}));
      return row ? ha.deepAll('ha-icon-button', row).find((b) => ha.visible(b) && b.label === 'Configure') ?? null : null;
    }`,
    `Configure ${title}`,
  );
  await waitFor(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Wait for the options', 15_000);
}

function calendarKey(stepName: string): string {
  return `calendar:${stepName}`;
}

/** Start adding Local calendar from the Add integration dialog. */
async function startLocalCalendar(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/config/integrations/dashboard', 'Open Integrations');
  await press(ctx, target('ha-button', { text: 'Add integration', within: 'ha-config-integrations-dashboard' }), 'Press Add integration');
  const search = target(TEXT_INPUT, { within: 'dialog-add-integration' });
  await waitFor(ctx, search, 'Wait for the brand search');
  await type(ctx, search, 'Local calendar', 'Search for Local calendar');
  await press(ctx, target('button', { text: 'Local calendar', within: 'dialog-add-integration' }), 'Choose Local calendar');
  await waitFor(ctx, target('input[name="calendar_name"]', { within: FLOW }), 'Wait for the setup form');
}

/** Submit the setup form; true once HA shows its success step. */
async function submitFlow(ctx: VerbContext): Promise<boolean> {
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Press Submit');
  return present(ctx, target('ha-button', { text: 'Finish', within: FLOW }), 'Wait for the success screen', 15_000);
}

/** Add a Local calendar with this name in one go; true once finished. */
async function addCalendar(ctx: VerbContext, name: string): Promise<boolean> {
  await startLocalCalendar(ctx);
  await type(ctx, target('input[name="calendar_name"]', { within: FLOW }), name, 'Name the calendar');
  const done = await submitFlow(ctx);
  if (done) await press(ctx, target('ha-button', { text: 'Finish', within: FLOW }), 'Press Finish');
  return done;
}

/** Open one entry's menu on the integration page and choose an item. */
async function entryMenu(ctx: VerbContext, domain: string, entry: string, item: string): Promise<void> {
  await goto(ctx, `/config/integrations/integration/${domain}`, `Open the ${domain} integration`);
  await waitFor(ctx, target('ha-config-entry-row', { textIncludes: entry, within: 'ha-config-integration-page' }), `Find ${entry}`, 15_000);
  await pressFound(
    ctx,
    `(ha) => {
      const row = ha.deepAll('ha-config-entry-row').find((r) => ha.visible(r) && (${TEXT})(r).includes(${JSON.stringify(entry)}));
      return row ? ha.deepAll('ha-dropdown > ha-icon-button', row).find(ha.visible) ?? null : null;
    }`,
    `Open the menu of ${entry}`,
  );
  await press(ctx, target(`ha-dropdown-item[value="${item}"]`), `Choose ${item}`);
}

/** Confirm a dialog-box with its primary button, if HA asks. */
async function confirmIfAsked(ctx: VerbContext, label: string): Promise<boolean> {
  const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
  const asked = await present(ctx, confirm, `Wait for the ${label} confirmation`, 5_000);
  if (asked) await press(ctx, confirm, `Confirm ${label}`);
  return asked;
}

/** The calendar's entity as Home Assistant reports it: absent, unavailable or live. */
async function calendarState(ctx: VerbContext, name: string, want: 'available' | 'gone'): Promise<{ state: string | null; matches: boolean }> {
  const seen = await observe<{ done: boolean; state: string | null }>(
    ctx,
    '/api/states',
    `(states) => {
      const entity = states.find((s) => s.entity_id.startsWith('calendar.') && s.attributes.friendly_name === ${JSON.stringify(name)});
      const state = entity ? entity.state : null;
      const available = state !== null && state !== 'unavailable';
      return { done: ${want === 'available' ? 'available' : '!available'}, state };
    }`,
    `Read the calendar "${name}" in Home Assistant`,
    // Disabling an entry unloads it; the entities leave the state machine
    // within a second or two, and re-enabling sets the entry up again.
    20_000,
  );
  return { state: seen.data?.state ?? null, matches: seen.satisfied };
}

/** The calendar a step names, or the one this scenario last set up. */
function calendarNamed(ctx: VerbContext, stepName: string | undefined): string {
  return stepName ? remembered(ctx, calendarKey(stepName), `calendar "${stepName}"`) : remembered(ctx, 'lastCalendar', 'Local calendar entry');
}

// --- Debug logging and an integration's own live logs (2026.11) -------------

/** The integration a step names, by its domain (its page's address). */
const DOMAINS: Readonly<Record<string, string>> = { Demo: 'demo', Tasmota: 'tasmota', MQTT: 'mqtt' };

function domainOf(integration: string): string {
  const domain = DOMAINS[integration];
  if (!domain) throw new Error(`Unknown integration "${integration}"; known: ${Object.keys(DOMAINS).join(', ')} (add it to DOMAINS in drivers/web/integrations.ts)`);
  return domain;
}

const PAGE = 'ha-config-integration-page';
const LIVE_LOG = 'dialog-live-log';
// The debug logging notice's own button: shown only while debug logging is on.
const SHOW_LOGS = target('ha-button', { text: 'Show logs', within: PAGE });

async function openIntegration(ctx: VerbContext, domain: string): Promise<void> {
  await goto(ctx, `/config/integrations/integration/${domain}`, `Open the ${domain} integration`);
  await waitFor(ctx, target('hass-subpage', { within: PAGE }), `Wait for the ${domain} integration`, 20_000);
}

/**
 * The open log dialog's lines, as its viewer holds them (ANSI colors
 * stripped), and the logger each record names. A record starts
 * "<date> <time> <LEVEL> (<thread>) [<logger>] "; a line without that start
 * continues the record above it (a traceback).
 */
const LOG_LINES = `(ha) => {
  const dialog = ha.deepAll('${LIVE_LOG}')[0];
  const viewer = dialog ? ha.deepAll('ha-log-viewer', dialog)[0] : null;
  const lines = viewer && Array.isArray(viewer.lines) ? viewer.lines.map((l) => String(l).replace(/\\x1b\\[[0-9;]*m/g, '')) : [];
  const loggers = lines.map((l) => /^\\d{4}-\\d{2}-\\d{2} \\S+ [A-Z]+ \\(.*?\\) \\[([^\\]]+)\\] /.exec(l)).filter(Boolean).map((m) => m[1]);
  const live = !!dialog && ha.deepAll('.live-indicator', dialog).some(ha.visible);
  return { count: lines.length, loggers, lines: lines.slice(-20), live };
}`;

interface LogLines extends JsonObject {
  count: number;
  loggers: string[];
  lines: string[];
  live: boolean;
}

// Demo's geolocation events change once a minute (demo/geo_location.py
// DEFAULT_UPDATE_INTERVAL) and Demo logs each change at debug level, so a
// new line is due within 60 s of any moment; 90 s leaves room for a busy host.
const NEW_LINE_WAIT_MS = 90_000;

// --- Discovery: a device Home Assistant found, offered for setup ------------

// A Tasmota plug's discovery message (Tasmota's "native discovery"), the shape
// a plug sends on tasmota/discovery/<MAC>/config. Home Assistant's Tasmota
// setup only needs one to arrive; synthetic values throughout.
const TASMOTA_MAC = 'DC4F22A1B2C3';
const TASMOTA_DISCOVERY = JSON.stringify({
  ip: '192.0.2.50', dn: 'Shed plug', fn: ['Shed plug', null, null, null, null, null, null, null], hn: 'tasmota-shed', mac: TASMOTA_MAC,
  md: 'Sonoff Basic', ty: 0, if: 0, ofln: 'Offline', onln: 'Online', state: ['OFF', 'ON', 'TOGGLE', 'HOLD'], sw: '13.0.0', t: 'tasmota_A1B2C3',
  ft: '%prefix%/%topic%/', tp: ['cmnd', 'stat', 'tele'], rl: [1, 0, 0, 0, 0, 0, 0, 0], swc: [-1, -1, -1, -1, -1, -1, -1, -1], swn: [null, null, null, null, null, null, null, null],
  btn: [0, 0, 0, 0, 0, 0, 0, 0], so: { 4: 0, 11: 0, 13: 0, 17: 0, 20: 0, 30: 0, 68: 0, 73: 0, 82: 0, 114: 0, 117: 0 }, lk: 0, lt_st: 0, sho: [0, 0, 0, 0], ver: 1,
});

/** The Discovered cards on Settings > Devices & services that mention `name`, once the page has drawn. */
async function discoveredCards(ctx: VerbContext, name: string, wantOne: boolean, timeoutMs: number): Promise<{ drawn: boolean; cards: string[] }> {
  const seen = await until<{ drawn: boolean; cards: string[] }>(
    ctx,
    `(ha) => {
      const dashboard = ha.deepAll('ha-config-integrations-dashboard')[0];
      // A card draws its text in nested shadow roots; read every one of them.
      const text = (el) => [el, ...ha.deepAll('*', el)].filter((e) => e.shadowRoot).map((e) => e.shadowRoot.textContent).join(' ').replace(/\\s+/g, ' ').trim();
      const drawn = !!dashboard && ha.deepAll('ha-integration-card', dashboard).some(ha.visible);
      const cards = dashboard ? ha.deepAll('ha-config-flow-card', dashboard).filter(ha.visible).map(text).filter((t) => t.includes(${JSON.stringify(name)})) : [];
      return { done: drawn && (${wantOne} ? cards.length > 0 : cards.length === 0), drawn, cards };
    }`,
    `Look for a discovered "${name}"`,
    timeoutMs,
  );
  await capture(ctx, 'Discovered devices');
  return { drawn: seen.data?.drawn === true, cards: seen.data?.cards ?? [] };
}

/** Delete every entry of an integration from its page (an earlier run's, or this one's). */
async function deleteEntries(ctx: VerbContext, domain: string): Promise<number> {
  await openIntegration(ctx, domain);
  let deleted = 0;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { titles } = await read<{ titles: string[] }>(
      ctx,
      `(ha) => ({ titles: ha.deepAll('ha-config-entry-row').filter(ha.visible).map((r) => (${TEXT})(r)) })`,
      `Read the ${domain} entries`,
    );
    if (titles.length === 0) break;
    await pressFound(ctx, `(ha) => { const row = ha.deepAll('ha-config-entry-row').find(ha.visible); return row ? ha.deepAll('ha-dropdown > ha-icon-button', row).find(ha.visible) ?? null : null; }`, `Open the menu of the ${domain} entry`);
    await press(ctx, target('ha-dropdown-item[value="delete"]'), 'Choose Delete');
    await confirmIfAsked(ctx, 'delete');
    deleted += 1;
    await until(ctx, `(ha) => ({ done: ha.deepAll('ha-config-entry-row').filter(ha.visible).length < ${titles.length} })`, `Wait for the ${domain} entry to go`, 15_000);
  }
  return deleted;
}

/** What the open setup dialog shows now: which kind of step, and its main button. */
const FLOW_NOW = `(ha) => {
  const flow = ha.deepAll('${'dialog-data-entry-flow'}')[0];
  const kinds = ['form', 'abort', 'create-entry', 'menu', 'progress', 'loading', 'external'];
  const kind = flow ? kinds.find((k) => ha.deepAll('step-flow-' + k, flow).some(ha.visible)) || null : null;
  const button = flow ? ha.deepAll('ha-button[slot="primaryAction"]', flow).filter(ha.visible).map(ha.text)[0] ?? '' : '';
  return { open: !!flow && button !== '', kind, button };
}`;

export const verbs = {
  // The integration page's menu > Enable debug logging, unless the page
  // already says it is on.
  async debugOn(ctx: VerbContext, body?: { integration?: string }): Promise<{ on: boolean; wasOn: boolean }> {
    const domain = domainOf(required(body?.integration, 'integration'));
    await openIntegration(ctx, domain);
    const wasOn = await present(ctx, SHOW_LOGS, 'Is debug logging already on?', 3_000);
    if (!wasOn) {
      await press(ctx, target('ha-dropdown[slot="toolbar-icon"] > ha-icon-button[slot="trigger"]', { within: PAGE }), 'Open the integration menu');
      await press(ctx, target('ha-dropdown-item', { text: 'Enable debug logging' }), 'Choose Enable debug logging');
    }
    const on = await present(ctx, SHOW_LOGS, 'Wait for the debug logging notice', 15_000);
    return { on, wasOn };
  },

  async showLogs(ctx: VerbContext, body?: { integration?: string }): Promise<{ live: boolean }> {
    const domain = domainOf(required(body?.integration, 'integration'));
    ctx.state.set('liveLogDomain', domain);
    await press(ctx, SHOW_LOGS, 'Press Show logs');
    // Live once Home Assistant answered the subscription with the backlog.
    const seen = await until<LogLines>(ctx, `(ha) => { const s = (${LOG_LINES})(ha); return { ...s, done: s.live }; }`, 'Wait for the logs to go live', 20_000);
    await capture(ctx, `The logs of ${domain}`);
    return { live: seen.satisfied };
  },

  // Every record the dialog shows is the integration's own (its domain's
  // logger or a child of it), and the count grows while it stays open.
  async onlyItsLines(ctx: VerbContext, body?: { integration?: string }): Promise<{ someLines: boolean; onlyIts: boolean; newArrived: boolean; before: number; after: number; foreign: string[]; sample: string[] }> {
    const domain = domainOf(required(body?.integration, 'integration'));
    const first = await read<LogLines>(ctx, LOG_LINES, 'Count the lines shown');
    const grown = await until<LogLines>(ctx, `(ha) => { const s = (${LOG_LINES})(ha); return { ...s, done: s.count > ${first.count} }; }`, 'Wait for a new line to arrive', NEW_LINE_WAIT_MS);
    await capture(ctx, 'New lines in the logs');
    const now = grown.data ?? first;
    const own = `homeassistant.components.${domain}`;
    const foreign = now.loggers.filter((logger) => logger !== own && !logger.startsWith(`${own}.`));
    ctx.state.set('liveLogShown', JSON.stringify(now.lines));
    return { someLines: now.loggers.length > 0, onlyIts: now.loggers.length > 0 && foreign.length === 0, newArrived: grown.satisfied, before: first.count, after: now.count, foreign, sample: now.lines.slice(-3) };
  },

  // The dialog's Download saves what it captured as a .log file; the saved
  // file is opened in the browser and must hold the lines the dialog showed.
  async downloadCaptured(ctx: VerbContext): Promise<{ downloaded: boolean; holdsShown: boolean; name: string | null }> {
    const domain = remembered(ctx, 'liveLogDomain', 'integration whose logs are open');
    const shown = JSON.parse(remembered(ctx, 'liveLogShown', 'log lines shown')) as string[];
    const before = await watchDownloads(ctx);
    await press(ctx, target('ha-button', { text: 'Download', within: LIVE_LOG }), 'Press Download');
    const name = await downloadStarted(ctx, before, 'Wait for the download to start');
    const texts = await readDownloads(ctx, new RegExp(`^(\\.org\\.chromium\\.Chromium\\.\\w+|home-assistant_${domain}_.+\\.log)$`));
    const lines = shown.map((line) => line.trim()).filter(Boolean);
    const holdsShown = lines.length > 0 && texts.some((text) => lines.every((line) => text.includes(line)));
    await capture(ctx, 'The downloaded log lines');
    return { downloaded: texts.length > 0, holdsShown, name };
  },

  // The debug logging notice's Disable. Home Assistant then downloads the
  // full log, or (with no log file) says it cannot; either way it is off.
  async debugOff(ctx: VerbContext, body?: { integration?: string }): Promise<{ off: boolean }> {
    const domain = domainOf(required(body?.integration, 'integration'));
    await openIntegration(ctx, domain);
    if (await present(ctx, SHOW_LOGS, 'Is debug logging on?', 5_000)) {
      await press(ctx, target('ha-button', { text: 'Disable', within: PAGE }), 'Press Disable on the debug logging notice');
      const ok = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
      if (await present(ctx, ok, 'Check whether Home Assistant says the log cannot be downloaded', 3_000)) await press(ctx, ok, 'Close the notice');
    }
    const off = await until(ctx, `(ha) => ({ done: !ha.deepAll('ha-button').some((b) => ha.visible(b) && ha.text(b) === 'Show logs') })`, 'Wait for the debug logging notice to go', 15_000);
    await capture(ctx, `${domain} without debug logging`);
    return { off: off.satisfied };
  },

  // The plug's discovery message, published from the MQTT page as the plug
  // would send it (not retained: only instances listening now hear it). A
  // Tasmota left set up by an earlier run would swallow the discovery, since
  // Home Assistant allows one, so it is removed first.
  async tasmotaAnnounces(ctx: VerbContext): Promise<{ discovered: boolean; leftovers: number }> {
    const leftovers = await deleteEntries(ctx, 'tasmota');
    await mqtt.publish(ctx, { topic: `tasmota/discovery/${TASMOTA_MAC}/config`, payload: TASMOTA_DISCOVERY });
    await goto(ctx, '/config/integrations/dashboard', 'Open Settings > Devices & services');
    const seen = await discoveredCards(ctx, 'Tasmota', true, 20_000);
    return { discovered: seen.cards.length > 0, leftovers };
  },

  async openDiscovered(ctx: VerbContext, body?: { integration?: string }): Promise<{ opened: boolean }> {
    const name = required(body?.integration, 'integration');
    await goto(ctx, '/config/integrations/dashboard', 'Open Settings > Devices & services');
    await discoveredCards(ctx, name, true, 20_000);
    await pressFound(
      ctx,
      `(ha) => {
        const text = (el) => [el, ...ha.deepAll('*', el)].filter((e) => e.shadowRoot).map((e) => e.shadowRoot.textContent).join(' ');
        const card = ha.deepAll('ha-config-flow-card').find((c) => ha.visible(c) && text(c).includes(${JSON.stringify(name)}));
        return card ? ha.deepAll('ha-button', card).find((b) => ha.visible(b) && ha.text(b) === 'Add') ?? null : null;
      }`,
      `Press Add on the discovered ${name}`,
    );
    const seen = await until(ctx, `(ha) => { const s = (${FLOW_NOW})(ha); return { ...s, done: s.open }; }`, `Wait for the ${name} setup`, 20_000);
    await capture(ctx, `Setting up ${name}`);
    return { opened: seen.satisfied };
  },

  // Each form the setup shows gets Submit (Tasmota asks only to confirm),
  // until Home Assistant says it is set up; then Finish.
  async completeDiscovered(ctx: VerbContext, body?: { integration?: string }): Promise<{ created: boolean; steps: number }> {
    const name = required(body?.integration, 'integration');
    let steps = 0;
    for (; steps < 4; steps += 1) {
      const now = await until<{ kind: string | null; button: string }>(ctx, `(ha) => { const s = (${FLOW_NOW})(ha); return { ...s, done: s.open && s.kind !== 'loading' && s.kind !== 'progress' }; }`, `Read the ${name} setup step`, 20_000);
      const kind = now.data?.kind ?? null;
      if (kind !== 'form') break;
      await press(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), `Press ${now.data?.button || 'Submit'}`);
      await until(ctx, `(ha) => { const s = (${FLOW_NOW})(ha); return { done: s.kind !== 'form' || s.button !== ${JSON.stringify(now.data?.button ?? '')} }; }`, 'Wait for the next step', 15_000);
    }
    const end = await until<{ kind: string | null }>(ctx, `(ha) => { const s = (${FLOW_NOW})(ha); return { ...s, done: s.kind === 'create-entry' || s.kind === 'abort' }; }`, `Wait for ${name} to be set up`, 20_000);
    await capture(ctx, `${name} set up`);
    const created = end.data?.kind === 'create-entry';
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), created ? 'Press Finish' : 'Close');
    await dialogClosed(ctx, FLOW);
    return { created, steps };
  },

  async noLongerDiscovered(ctx: VerbContext, body?: { integration?: string }): Promise<{ gone: boolean; cards: string[] }> {
    const name = required(body?.integration, 'integration');
    await goto(ctx, '/config/integrations/dashboard', 'Open Settings > Devices & services');
    const seen = await discoveredCards(ctx, name, false, 15_000);
    return { gone: seen.drawn && seen.cards.length === 0, cards: seen.cards };
  },

  async removeIntegration(ctx: VerbContext, body?: { integration?: string }): Promise<{ removed: boolean; deleted: number }> {
    const domain = domainOf(required(body?.integration, 'integration'));
    const deleted = await deleteEntries(ctx, domain);
    await openIntegration(ctx, domain);
    const none = await until(ctx, `(ha) => ({ done: !ha.deepAll('ha-config-entry-row').some(ha.visible) })`, `Check no ${domain} entry is left`, 10_000);
    await capture(ctx, `${domain} removed`);
    return { removed: deleted > 0 && none.satisfied, deleted };
  },

  async submitCalendarWithoutName(ctx: VerbContext): Promise<{ submitted: boolean }> {
    await startLocalCalendar(ctx);
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Press Submit with the name left empty');
    return { submitted: true };
  },

  // What the person sees after submitting an incomplete form: HA's message,
  // and which field is required and still empty (its label carries the *).
  async toldWhatIsMissing(ctx: VerbContext): Promise<{ message: string; missing: string[]; finished: boolean; toldMissing: boolean; notFinished: boolean }> {
    await waitFor(ctx, target('ha-alert', { within: FLOW }), 'Wait for the message', 10_000);
    const form = await read<{ message: string; missing: string[]; finished: boolean }>(
      ctx,
      `(ha) => {
        const flow = ha.deepAll('${FLOW}')[0];
        const message = flow ? ha.deepAll('ha-alert', flow).filter(ha.visible).map((a) => (${TEXT})(a)).join(' ') : '';
        const fields = flow ? ha.deepAll('ha-input', flow).filter(ha.visible) : [];
        const missing = fields
          .filter((f) => f.required && !(f.value || '').trim())
          .map((f) => String(f.label || '').replace(/\\*$/, '').trim());
        const finished = flow ? ha.deepAll('ha-button', flow).some((b) => ha.visible(b) && ha.text(b) === 'Finish') : false;
        return { message, missing, finished };
      }`,
      'Read the form',
    );
    await capture(ctx, 'The form after Submit');
    return {
      ...form,
      // HA says required answers are missing, and the one empty required
      // field (its label starred) is the calendar name.
      toldMissing: /required/i.test(form.message) && form.missing.length === 1 && /calendar name/i.test(form.missing[0] ?? ''),
      notFinished: !form.finished,
    };
  },

  async nameCalendarAndSubmit(ctx: VerbContext, body?: { name?: string }): Promise<{ finished: boolean; confirmation: string }> {
    const stepName = required(body?.name, 'calendar name');
    const name = unique(stepName);
    ctx.state.set(calendarKey(stepName), name);
    ctx.state.set('lastCalendar', name);
    await type(ctx, target('input[name="calendar_name"]', { within: FLOW }), name, 'Name the calendar');
    const finished = await submitFlow(ctx);
    const { confirmation } = await read<{ confirmation: string }>(
      ctx,
      `(ha) => { const step = ha.deepAll('step-flow-create-entry')[0]; return { confirmation: step ? (${TEXT})(step) : '' }; }`,
      'Read the success message',
    );
    if (finished) await press(ctx, target('ha-button', { text: 'Finish', within: FLOW }), 'Press Finish');
    return { finished, confirmation };
  },

  async hasCalendar(ctx: VerbContext, body?: { name?: string }): Promise<{ added: boolean }> {
    const stepName = required(body?.name, 'calendar name');
    const name = unique(stepName);
    ctx.state.set(calendarKey(stepName), name);
    ctx.state.set('lastCalendar', name);
    return { added: await addCalendar(ctx, name) };
  },

  async integrationListed(ctx: VerbContext, body?: { integration?: string }): Promise<{ listed: boolean }> {
    const integration = required(body?.integration, 'integration');
    await goto(ctx, '/config/integrations/dashboard', 'Open Integrations');
    const listed = await present(ctx, target('ha-integration-card, a', { textIncludes: integration, within: 'ha-config-integrations-dashboard' }), `Find ${integration}`, 15_000);
    await capture(ctx, 'Integrations');
    return { listed };
  },

  async calendarInEntities(ctx: VerbContext, body?: { name?: string }): Promise<{ listed: boolean }> {
    const name = remembered(ctx, calendarKey(required(body?.name, 'calendar name')), 'calendar');
    await goto(ctx, `/config/entities?search=${encodeURIComponent(name)}`, 'Search Entities for the calendar');
    const listed = await present(ctx, target('.mdc-data-table__row', { textIncludes: name, within: 'ha-config-entities' }), 'Find the calendar', 15_000);
    await capture(ctx, 'Entities');
    return { listed };
  },

  async calendarNotInEntities(ctx: VerbContext, body?: { name?: string }): Promise<{ absent: boolean }> {
    const name = remembered(ctx, calendarKey(required(body?.name, 'calendar name')), 'calendar');
    await goto(ctx, `/config/entities?search=${encodeURIComponent(name)}`, 'Search Entities for the calendar');
    await waitFor(ctx, target('ha-data-table', { within: 'ha-config-entities' }), 'Wait for the entities list');
    // The table filters as it loads; give it until the list settles on no rows.
    const settled = await until(
      ctx,
      `(ha) => ({ done: !ha.deepAll('.mdc-data-table__row', ha.deepAll('ha-config-entities')[0] ?? document).some((r) => ha.visible(r) && ha.text(r).includes(${JSON.stringify(name)})) })`,
      'Wait for the calendar to be absent',
      10_000,
    );
    await capture(ctx, 'Entities');
    return { absent: settled.satisfied };
  },

  // Still set up: the entry is listed on its integration page and its
  // calendar is live in Home Assistant.
  async calendarSetUp(ctx: VerbContext, body?: { name?: string }): Promise<{ listed: boolean; failed: boolean; live: boolean }> {
    const name = calendarNamed(ctx, body?.name);
    await goto(ctx, '/config/integrations/integration/local_calendar', 'Open the Local calendar integration');
    const listed = await present(ctx, target('ha-config-entry-row', { textIncludes: name, within: 'ha-config-integration-page' }), `Find ${name}`, 15_000);
    const { failed } = await read<{ failed: boolean }>(
      ctx,
      `(ha) => {
        const row = ha.deepAll('ha-config-entry-row').find((r) => ha.visible(r) && (${TEXT})(r).includes(${JSON.stringify(name)}));
        return { failed: !!row && /failed|not loaded|retrying/i.test((${TEXT})(row)) };
      }`,
      'Read the entry',
    );
    await capture(ctx, 'Local calendar entries');
    const { matches } = await calendarState(ctx, name, 'available');
    return { listed, failed, live: matches };
  },

  async setEntryEnabled(ctx: VerbContext, body?: { name?: string; enabled?: string }): Promise<{ done: boolean; confirmed: boolean }> {
    const name = calendarNamed(ctx, body?.name);
    const enable = body?.enabled === 'yes';
    await entryMenu(ctx, 'local_calendar', name, enable ? 'enable' : 'disable');
    const confirmed = await confirmIfAsked(ctx, enable ? 'enable' : 'disable');
    // A disabled entry moves under "Disabled" with an Enable button instead of a menu item.
    const done = await present(
      ctx,
      enable ? target('ha-config-entry-row', { textIncludes: name, within: 'ha-config-integration-page' }) : target('*', { textIncludes: 'Disabled', within: 'ha-config-integration-page' }),
      'Wait for the entry to change',
      10_000,
    );
    await capture(ctx, enable ? 'Entry enabled' : 'Entry disabled');
    return { done, confirmed };
  },

  async calendarAvailability(ctx: VerbContext, body?: { name?: string; want?: string }): Promise<{ state: string | null; matches: boolean }> {
    const name = remembered(ctx, calendarKey(required(body?.name, 'calendar name')), 'calendar');
    return calendarState(ctx, name, body?.want === 'gone' ? 'gone' : 'available');
  },

  async deleteEntry(ctx: VerbContext, body?: { name?: string }): Promise<{ confirmed: boolean }> {
    const name = calendarNamed(ctx, body?.name);
    await entryMenu(ctx, 'local_calendar', name, 'delete');
    return { confirmed: await confirmIfAsked(ctx, 'delete') };
  },

  async entryGone(ctx: VerbContext, body?: { name?: string }): Promise<{ gone: boolean }> {
    const name = calendarNamed(ctx, body?.name);
    await goto(ctx, '/config/integrations/dashboard', 'Open Integrations');
    await waitFor(ctx, target('ha-button', { text: 'Add integration', within: 'ha-config-integrations-dashboard' }), 'Wait for Integrations');
    // Other scenarios may have Local calendar entries of their own, so the
    // check is that THIS calendar's entry is gone from its integration.
    await goto(ctx, '/config/integrations/integration/local_calendar', 'Open the Local calendar integration');
    const settled = await until(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-config-integration-page')[0];
        const drawn = !!page && ha.visible(page);
        const rows = ha.deepAll('ha-config-entry-row').filter((r) => ha.visible(r) && (${TEXT})(r).includes(${JSON.stringify(name)}));
        return { done: drawn && rows.length === 0 };
      }`,
      'Wait for the entry to be gone',
      10_000,
    );
    await capture(ctx, 'Local calendar entries');
    return { gone: settled.satisfied };
  },
  // --- Workday: options after setup -----------------------------------------
  //
  // Workday sets up offline with no country: one binary sensor, "Workday
  // Sensor", whose attributes list the weekdays it counts. HA refuses a
  // second identical entry, so the scenario removes its own at the end.

  async setUpNamed(ctx: VerbContext, body?: { integration?: string; name?: string }): Promise<{ added: boolean; renamed: boolean }> {
    workdayOnly(required(body?.integration, 'integration'));
    const stepName = required(body?.name, 'entry name');
    const title = unique(stepName);
    ctx.state.set(`entry:${stepName}`, title);
    ctx.state.set('workdayEntry', title);
    await goto(ctx, '/config/integrations/dashboard', 'Open Integrations');
    await press(ctx, target('ha-button', { text: 'Add integration', within: 'ha-config-integrations-dashboard' }), 'Press Add integration');
    const search = target(TEXT_INPUT, { within: 'dialog-add-integration' });
    await waitFor(ctx, search, 'Wait for the brand search');
    await type(ctx, search, 'Workday', 'Search for Workday');
    await press(ctx, target('button', { text: 'Workday', within: 'dialog-add-integration' }), 'Choose Workday');
    // First the country (left empty), then the days; the defaults are Monday to Friday.
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Submit without a country', 15_000);
    const days = await until<{ done: boolean }>(ctx, `(ha) => ({ done: !!(${dayChip('Monday')})(ha) })`, 'Wait for the days', 15_000);
    if (!days.satisfied) throw new Error('Workday did not ask for the days');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Press Submit');
    // Done: "Name and assign" offers to name the new service and put it in an area.
    const skip = target('ha-button', { text: 'Skip and finish', within: FLOW });
    const added = await present(ctx, skip, 'Wait for the success step', 15_000);
    if (added) await press(ctx, skip, 'Press Skip and finish');
    await dialogClosed(ctx, FLOW);
    // The entry's own name, as a person gives it: the entry menu > Rename.
    await entryMenu(ctx, 'workday', 'Workday Sensor', 'rename');
    const field = target(TEXT_INPUT, { within: 'dialog-box' });
    await waitFor(ctx, field, 'Wait for the new name field');
    await type(ctx, field, title, `Name it ${title}`);
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Press OK');
    await dialogClosed(ctx, 'dialog-box');
    const renamed = await present(ctx, target('ha-config-entry-row', { textIncludes: title, within: 'ha-config-integration-page' }), 'Wait for the new name', 10_000);
    return { added, renamed };
  },

  async workdayDayOff(ctx: VerbContext, body?: { integration?: string; name?: string; day?: string }): Promise<{ saved: boolean }> {
    workdayOnly(required(body?.integration, 'integration'));
    const day = required(body?.day, 'day');
    await openWorkdayOptions(ctx);
    // Each chosen day is a chip with its own remove button.
    await pressFound(ctx, `(ha) => { const chip = (${dayChip(day)})(ha); return chip && chip.shadowRoot ? chip.shadowRoot.querySelector('button.remove') : null; }`, `Remove ${day} from the workdays`);
    const gone = await until<{ done: boolean }>(ctx, `(ha) => ({ done: !(${dayChip(day)})(ha) })`, `Wait for ${day} to leave the list`, 5_000);
    if (!gone.satisfied) throw new Error(`${day} is still among the workdays`);
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Press Submit');
    if (await present(ctx, target('ha-button', { text: 'Finish', within: FLOW }), 'Wait for the saved step', 10_000)) {
      await press(ctx, target('ha-button', { text: 'Finish', within: FLOW }), 'Press Finish');
    }
    return { saved: await dialogClosed(ctx, FLOW) };
  },

  // Saving options reloads the entry: its sensor comes back, live, with the
  // new options (HA unloads and sets it up again).
  async reloadedWithEntities(ctx: VerbContext, body?: { integration?: string }): Promise<{ loaded: boolean; sensor: boolean }> {
    workdayOnly(required(body?.integration, 'integration'));
    const title = String(ctx.state.get('workdayEntry') ?? '');
    await goto(ctx, '/config/integrations/integration/workday', 'Open the Workday integration');
    const row = await until<{ done: boolean; text: string }>(
      ctx,
      `(ha) => { const row = ha.deepAll('ha-config-entry-row').find((r) => ha.visible(r) && (${TEXT})(r).includes(${JSON.stringify(title)})); const text = row ? (${TEXT})(row) : ''; return { done: !!row && /entities/.test(text) && !/Failed|not loaded|Disabled/i.test(text), text }; }`,
      'Read the entry',
      15_000,
    );
    await capture(ctx, 'The Workday entry');
    const sensor = await observe<{ done: boolean }>(ctx, '/api/states', `(states) => ({ done: states.some((s) => ${WORKDAY_SENSOR}(s) && s.state !== 'unavailable') })`, 'Read the Workday sensor');
    return { loaded: row.satisfied, sensor: sensor.satisfied };
  },

  async treatsDayOff(ctx: VerbContext, body?: { integration?: string; day?: string }): Promise<{ workdays: string[]; dayOff: boolean }> {
    workdayOnly(required(body?.integration, 'integration'));
    const key = dayKey(required(body?.day, 'day'));
    const seen = await observe<{ done: boolean; workdays: string[] }>(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((x) => ${WORKDAY_SENSOR}(x)); const workdays = s && Array.isArray(s.attributes.workdays) ? s.attributes.workdays : []; return { done: workdays.length > 0 && !workdays.includes(${JSON.stringify(key)}), workdays }; }`,
      'Read the Workday sensor',
    );
    return { workdays: seen.data?.workdays ?? [], dayOff: seen.satisfied };
  },

  // The options form, opened again after the reload: the day is not among
  // the workdays it offers to keep (and the others still are).
  async optionsShowDayOff(ctx: VerbContext, body?: { integration?: string; day?: string }): Promise<{ dayOff: boolean; othersKept: boolean }> {
    workdayOnly(required(body?.integration, 'integration'));
    const day = required(body?.day, 'day');
    await openWorkdayOptions(ctx);
    const { dayOff, othersKept } = await read<{ dayOff: boolean; othersKept: boolean }>(
      ctx,
      `(ha) => ({ dayOff: !(${dayChip(day)})(ha), othersKept: !!(${dayChip('Monday')})(ha) })`,
      'Read the workdays in the options',
    );
    await capture(ctx, 'The Workday options');
    await pressFound(ctx, iconButton('Close', FLOW), 'Close the options without saving');
    await dialogClosed(ctx, FLOW);
    return { dayOff, othersKept };
  },

  async removeNamedEntry(ctx: VerbContext, body?: { name?: string; integration?: string }): Promise<{ confirmed: boolean }> {
    workdayOnly(required(body?.integration, 'integration'));
    const title = remembered(ctx, `entry:${required(body?.name, 'entry name')}`, 'entry');
    await entryMenu(ctx, 'workday', title, 'delete');
    return { confirmed: await confirmIfAsked(ctx, 'delete') };
  },

  async namedEntryGone(ctx: VerbContext, body?: { name?: string; integration?: string }): Promise<{ gone: boolean }> {
    workdayOnly(required(body?.integration, 'integration'));
    remembered(ctx, `entry:${required(body?.name, 'entry name')}`, 'entry');
    const seen = await observe<{ done: boolean }>(ctx, '/api/states', `(states) => ({ done: !states.some((s) => ${WORKDAY_SENSOR}(s)) })`, 'Check the Workday sensor is gone', 15_000);
    return { gone: seen.satisfied };
  },
};

export const verbsMeta = {
  debugOn: { title: 'Turn on debug logging' },
  showLogs: { title: "Show the integration's logs" },
  onlyItsLines: { title: "Read the integration's log lines" },
  downloadCaptured: { title: 'Download the captured log lines' },
  debugOff: { title: 'Turn off debug logging' },
  tasmotaAnnounces: { title: 'A Tasmota plug announces itself' },
  openDiscovered: { title: 'Open a discovered device' },
  completeDiscovered: { title: 'Finish setting up a discovered device' },
  noLongerDiscovered: { title: 'Check nothing is left to set up' },
  removeIntegration: { title: 'Remove the integration' },
  submitCalendarWithoutName: { title: 'Submit Local calendar without a name' },
  toldWhatIsMissing: { title: 'Read what the form says is missing' },
  nameCalendarAndSubmit: { title: 'Name the calendar and submit' },
  hasCalendar: { title: 'Add a Local calendar' },
  integrationListed: { title: 'Find the integration' },
  calendarInEntities: { title: 'Find the calendar in Entities' },
  calendarNotInEntities: { title: 'Check the calendar is gone from Entities' },
  calendarSetUp: { title: 'Check the calendar is still set up' },
  setEntryEnabled: { title: 'Enable or disable the entry' },
  calendarAvailability: { title: 'Read the calendar in Home Assistant' },
  deleteEntry: { title: 'Delete the entry' },
  entryGone: { title: 'Check the entry is gone' },
  setUpNamed: { title: 'Set up Workday and name its entry' },
  workdayDayOff: { title: 'Change the Workday options' },
  reloadedWithEntities: { title: 'Check the entry reloaded with its entities' },
  treatsDayOff: { title: 'Read the workdays Home Assistant uses' },
  optionsShowDayOff: { title: 'Read the saved options' },
  removeNamedEntry: { title: 'Remove the entry' },
  namedEntryGone: { title: 'Check the entry is gone' },
};
