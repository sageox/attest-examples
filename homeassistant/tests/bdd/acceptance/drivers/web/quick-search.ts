import type { JsonValue, VerbContext } from '@sageox/attest';

import { capture, goto, press, read, target, type, until, waitFor, waitForPath } from './home.js';
import { appears } from './login.js';

// Quick search (2026.2): one box that finds pages, commands, entities,
// devices and areas. Opened here from the search button in Settings' top bar,
// the same dialog Ctrl+K opens (a key chord the session cannot send).

const QUICK_BAR = 'ha-quick-bar';
const PICKER = 'ha-picker-combo-box';

function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`No ${what} recorded yet: an earlier step must create it`);
  return value;
}

/** The results the open quick search holds: its section headings and rows, in order. */
const RESULTS = `(ha) => {
  const bar = ha.deepAll('${QUICK_BAR}')[0];
  const picker = bar ? ha.deepAll('${PICKER}', bar)[0] : null;
  // The list is virtualized (only rows near the screen are drawn), so the
  // whole result list is read from the picker the person scrolls through.
  const items = picker && Array.isArray(picker._items) ? picker._items : [];
  const sections = items.filter((item) => typeof item === 'string');
  const rows = items.filter((item) => item && typeof item === 'object' && item.primary).map((item) => ({ primary: String(item.primary), id: String(item.id || '') }));
  const drawn = picker ? ha.deepAll('ha-list-item-option', picker).filter(ha.visible).map(ha.text) : [];
  return { open: !!picker && ha.visible(picker), sections, rows: rows.slice(0, 60), drawn: drawn.slice(0, 20) };
}`;

interface Results {
  [key: string]: JsonValue;
  open: boolean;
  sections: string[];
  rows: { primary: string; id: string }[];
  drawn: string[];
}

async function openAndType(ctx: VerbContext, text: string): Promise<Results> {
  await goto(ctx, '/config/dashboard', 'Open Settings');
  const button = target('#button-quick-bar', { within: 'ha-config-dashboard' });
  await waitFor(ctx, button, 'Wait for the search button', 20_000);
  await press(ctx, button, 'Press Search');
  const box = target('input', { within: 'ha-input-search[appearance="outlined"]' });
  await waitFor(ctx, box, 'Wait for quick search');
  await type(ctx, box, text, `Type "${text}"`);
  const settled = await until<Results>(ctx, `(ha) => { const r = (${RESULTS})(ha); return { ...r, done: r.open && r.rows.length > 0 && r.drawn.length > 0 }; }`, `Wait for results for "${text}"`, 10_000);
  await capture(ctx, `Results for "${text}"`);
  return settled.data ?? { open: false, sections: [], rows: [], drawn: [] };
}

/**
 * Open quick search from Settings' search button, narrow it with one of its
 * chips ("Commands", "Navigate"), type, and pick the row with this title
 * (and, when given, this second line). True once the row was there to pick.
 */
async function pickFromQuickSearch(ctx: VerbContext, chip: string, text: string, title: string, secondLine: string | null): Promise<boolean> {
  await goto(ctx, '/config/dashboard', 'Open Settings');
  const button = target('#button-quick-bar', { within: 'ha-config-dashboard' });
  await waitFor(ctx, button, 'Wait for the search button', 20_000);
  await press(ctx, button, 'Press Search');
  const box = target('input', { within: 'ha-input-search[appearance="outlined"]' });
  await waitFor(ctx, box, 'Wait for quick search');
  await press(ctx, target('ha-filter-chip', { text: chip, within: QUICK_BAR }), `Narrow quick search to ${chip}`);
  await type(ctx, box, text, `Type "${text}"`);
  const row = target('ha-list-item-option', { text: title, ...(secondLine ? { textIncludes: secondLine } : {}), within: PICKER });
  if (!(await appears(ctx, row, `Wait for "${title}" in the results`, 10_000))) return false;
  await press(ctx, row, `Pick "${title}"`);
  return true;
}

export const verbs = {
  // Commands > "Automations" (second line "Reload"): what reloads automations
  // from quick search.
  async runReloadAutomationsCommand(ctx: VerbContext): Promise<{ ran: boolean; closed: boolean }> {
    const ran = await pickFromQuickSearch(ctx, 'Commands', 'automations', 'Automations', 'Reload');
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${PICKER}').some(ha.visible) })`, 'Wait for quick search to close', 10_000);
    await capture(ctx, 'After the reload command');
    return { ran, closed: closed.satisfied };
  },

  // Commands mode lists actions only; "Logs" is under Navigate.
  async goToLogsFromQuickSearch(ctx: VerbContext, body?: { text?: string }): Promise<{ picked: boolean }> {
    const text = body?.text;
    if (!text) throw new Error('goToLogsFromQuickSearch needs what to type');
    return { picked: await pickFromQuickSearch(ctx, 'Navigate', text, 'Logs', null) };
  },

  async onLogs(ctx: VerbContext): Promise<{ onLogs: boolean }> {
    const arrived = await waitForPath(ctx, '/config/logs$', 'Wait for the logs', 15_000);
    const drawn = await appears(ctx, target('ha-config-logs'), 'Wait for the logs page', 15_000);
    return { onLogs: arrived && drawn };
  },

  async searchFor(ctx: VerbContext, body?: { text?: string }): Promise<{ open: boolean; results: number }> {
    const text = body?.text;
    if (!text) throw new Error('searchFor needs the text');
    const results = await openAndType(ctx, text);
    ctx.state.set('quickSearchSections', JSON.stringify(results.sections));
    return { open: results.open, results: results.rows.length };
  },

  async sectionsShown(ctx: VerbContext): Promise<{ entities: boolean; devices: boolean; areas: boolean; sections: string[] }> {
    const results = await read<Results>(ctx, RESULTS, 'Read the results');
    await capture(ctx, 'The results');
    return {
      entities: results.sections.includes('Entities'),
      devices: results.sections.includes('Devices'),
      areas: results.sections.includes('Areas'),
      sections: results.sections,
    };
  },

  // The Devices chip narrows the results; then the first row is opened.
  async openFirstDevice(ctx: VerbContext): Promise<{ opened: boolean; device: string | null }> {
    await press(ctx, target('ha-filter-chip', { text: 'Devices', within: QUICK_BAR }), 'Narrow the results to Devices');
    const narrowed = await until<Results>(
      ctx,
      `(ha) => { const r = (${RESULTS})(ha); return { ...r, done: r.drawn.length > 0 && !r.sections.includes('Entities') && !r.sections.includes('Areas') }; }`,
      'Wait for only devices',
      10_000,
    );
    const first = narrowed.data?.rows[0]?.primary ?? null;
    if (!first) throw new Error('No device in the results');
    ctx.state.set('quickSearchDevice', first);
    await press(ctx, target('ha-list-item-option', { textIncludes: first, within: PICKER }), `Open "${first}"`);
    const opened = await waitForPath(ctx, '/config/devices/device/[^/]+$', 'Wait for the device page', 15_000);
    return { opened, device: first };
  },

  async devicePage(ctx: VerbContext): Promise<{ onDevicePage: boolean; device: string; named: boolean }> {
    const device = remembered(ctx, 'quickSearchDevice', 'device opened from quick search');
    const named = await appears(ctx, target('*', { text: device, within: 'ha-config-device-page' }), `Wait for ${device}'s page`, 15_000);
    const { onDevicePage } = await read<{ onDevicePage: boolean }>(ctx, `(ha) => ({ onDevicePage: /^\\/config\\/devices\\/device\\//.test(location.pathname) && ha.deepAll('ha-config-device-page').some(ha.visible) })`, 'Check the device page is showing');
    await capture(ctx, `${device}'s page`);
    return { onDevicePage, device, named };
  },

  // `automation` is the name the scenario gave it; the automation it saved
  // carries a per-run tag, and that exact name is what must show.
  async automationInResults(ctx: VerbContext): Promise<{ listed: boolean; name: string }> {
    const name = remembered(ctx, 'automationName', 'automation');
    const watch = await until<Results>(ctx, `(ha) => { const r = (${RESULTS})(ha); return { ...r, done: r.rows.some((row) => row.primary === ${JSON.stringify(name)}) }; }`, `Look for "${name}" in the results`, 10_000);
    await capture(ctx, 'The results');
    return { listed: watch.satisfied, name };
  },

  async openAutomationResult(ctx: VerbContext): Promise<{ opened: boolean }> {
    const name = remembered(ctx, 'automationName', 'automation');
    await press(ctx, target('ha-list-item-option', { textIncludes: name, within: PICKER }), `Open "${name}"`);
    return { opened: true };
  },

  // Picking an entity in quick search opens its details: for an automation,
  // its dialog, titled with its name, with the controls to run or edit it.
  async automationOpened(ctx: VerbContext): Promise<{ opened: boolean; name: string }> {
    const name = remembered(ctx, 'automationName', 'automation');
    const opened = await appears(ctx, target('*', { text: name, within: 'ha-more-info-dialog' }), `Wait for "${name}" to open`, 10_000);
    await capture(ctx, `"${name}" open`);
    return { opened, name };
  },
};

export const verbsMeta = {
  runReloadAutomationsCommand: { title: 'Run the reload-automations command from quick search' },
  goToLogsFromQuickSearch: { title: 'Go to the logs from quick search' },
  onLogs: { title: 'Check the logs opened' },
  searchFor: { title: 'Open quick search and type' },
  sectionsShown: { title: 'Read which kinds of results showed' },
  openFirstDevice: { title: 'Narrow to Devices and open the first' },
  devicePage: { title: "Check the device's page opened" },
  automationInResults: { title: 'Look for the automation in the results' },
  openAutomationResult: { title: 'Open the automation from the results' },
  automationOpened: { title: 'Check the automation opened' },
};
