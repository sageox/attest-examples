import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, goto, press, read, target, type, until, waitFor } from './home.js';
import { changeTemplateState, deleteEntity, makeTemplate } from './maintenance.js';
import { markOne, pickOption, remembered, tag } from './more-info.js';

// Energy: its settings (Settings > Dashboards > Energy, /config/energy, in
// home-assistant/frontend src/panels/config/energy) and its dashboard
// (/energy, src/panels/energy and the hui-energy-* cards).
//
// The settings are one per home. Every `ready` instance starts with none
// (scripts/ha.sh seeds the meters' past but leaves the settings empty), so a
// scenario picks its sources itself and clears them again at the end.
// The seeded meters, per day of the fixture's time zone (UTC):
//   "Total energy 1": 12 kWh   "Total energy 2": 8 kWh (counted in MWh)
//   "Total gas 1": 3.6 m³
// Whole days hold exactly those totals. Today holds only the hours up to when
// the instance was seeded, so checks on today compare the dashboard with
// itself, and checks on exact numbers use whole past days.

const CONFIG = '/config/energy';
const DIALOGS: Readonly<Record<string, { add: string; dialog: string; tab: string }>> = {
  grid: { add: 'Add grid connection', dialog: 'dialog-energy-grid-settings', tab: 'electricity' },
  solar: { add: 'Add solar production', dialog: 'dialog-energy-solar-settings', tab: 'electricity' },
  battery: { add: 'Add battery system', dialog: 'dialog-energy-battery-settings', tab: 'electricity' },
  device: { add: 'Add device', dialog: 'dialog-energy-device-settings', tab: 'electricity' },
  gas: { add: 'Add gas source', dialog: 'dialog-energy-gas-settings', tab: 'gas' },
  water: { add: 'Add water source', dialog: 'dialog-energy-water-settings', tab: 'water' },
  'water device': { add: 'Add device', dialog: 'dialog-energy-device-settings-water', tab: 'water' },
};
const PERIOD = 'hui-energy-period-selector';
// Seeded use per whole day, as the dashboard shows it (kWh, m³).
const DAILY: Readonly<Record<string, number>> = { 'Total energy 1': 12, 'Total energy 2': 8, 'Total gas 1': 3.6 };
// Totals print with one or two decimals; this much either way is the same number.
const ROUNDING = 0.051;

/** A number the dashboard prints ("1.5 kWh", "12 kWh", "1,234.5 kWh") as a number. */
function amount(text: string): number | null {
  const match = /(-?[\d,]*\.?\d+)\s*(kWh|MWh|Wh|m³)/.exec(text);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ''));
  return match[2] === 'MWh' ? value * 1000 : match[2] === 'Wh' ? value / 1000 : value;
}

// --- Settings ---------------------------------------------------------------

/** Open the statistic picker labeled `label` in the open dialog and choose the meter. */
async function pickMeter(ctx: VerbContext, dialog: string, label: string, meter: string): Promise<void> {
  const face = await markOne(
    ctx,
    `(ha) => {
      const host = ha.deepAll('${dialog}')[0];
      const picker = host ? ha.deepAll('ha-statistic-picker', host).find((p) => ha.visible(p) && p.label === ${JSON.stringify(label)}) : null;
      return picker ? ha.deepAll('ha-picker-field, ha-combo-box-item', picker).filter(ha.visible).slice(0, 1) : [];
    }`,
    `Find "${label}"`,
  );
  await press(ctx, target(face), `Open "${label}"`);
  await pickOption(ctx, meter);
}

/** The one visible text field labeled `label` in the open dialog. */
async function dialogField(ctx: VerbContext, dialog: string, label: string): Promise<string> {
  return markOne(
    ctx,
    `(ha) => {
      const host = ha.deepAll('${dialog}')[0];
      return host ? ha.deepAll('ha-input', host).filter((i) => ha.visible(i) && i.label === ${JSON.stringify(label)}).map((i) => ha.deepAll('input', i)[0]) : [];
    }`,
    `Find "${label}"`,
  );
}

/** Save the open dialog; true once it closed. */
async function saveDialog(ctx: VerbContext, dialog: string): Promise<boolean> {
  await press(ctx, target('ha-button', { text: 'Save', within: dialog }), 'Press Save');
  const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${dialog}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for Home Assistant to save', 15_000);
  return closed.satisfied;
}

/** Open the settings tab and press its Add button for `kind`. */
async function startAdding(ctx: VerbContext, kind: string): Promise<{ dialog: string }> {
  const spec = DIALOGS[kind];
  if (!spec) throw new Error(`Unknown energy source "${kind}"`);
  await goto(ctx, `${CONFIG}/${spec.tab}`, 'Open the energy settings');
  const add = target('ha-button', { text: spec.add });
  await waitFor(ctx, add, 'Wait for the energy settings', 20_000);
  await press(ctx, add, `Press ${spec.add}`);
  await waitFor(ctx, target('ha-statistic-picker', { within: spec.dialog }), 'Wait for the source form');
  return { dialog: spec.dialog };
}

/** Every visible line of the energy settings tab, for reading what is configured. */
async function settingsLines(ctx: VerbContext, tab: string): Promise<string[]> {
  await goto(ctx, `${CONFIG}/${tab}`, 'Open the energy settings');
  await waitFor(ctx, target('ha-button', { textIncludes: 'Add' }), 'Wait for the energy settings', 20_000);
  const { lines } = await read<{ lines: string[] }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('ha-config-energy').find(ha.visible);
      const text = page ? ha.deepAll('*', page).filter((e) => e.shadowRoot).map((e) => [...e.shadowRoot.children].map((c) => c.innerText || '').join('\\n')).join('\\n') : '';
      return { lines: [...new Set(text.split('\\n').map((s) => s.trim()).filter(Boolean))] };
    }`,
    'Read the energy settings',
  );
  await capture(ctx, `Energy settings: ${tab}`);
  return lines;
}

// --- Dashboard --------------------------------------------------------------

// Page-side source: the period on screen and what the cards print. Totals
// come from the Totals card (one row per source), flows from the
// distribution card, the bars from the usage graph's own chart data.
const READ_DASHBOARD = `
  const hostsOf = (tag) => ha.deepAll(tag).filter(ha.visible);
  const selector = hostsOf('${PERIOD}')[0];
  const period = selector && selector._startDate ? { start: new Date(selector._startDate).getTime(), end: new Date(selector._endDate).getTime() } : null;
  const table = hostsOf('hui-energy-sources-table-card')[0];
  const rows = table ? [...table.shadowRoot.querySelectorAll('tr')].map((tr) => [...tr.children].map((td) => (td.innerText || '').trim())).filter((r) => r.length > 2 && r[1] && r[1] !== 'Source').map((r) => ({ name: r[1], energy: r[2] })) : [];
  const dist = hostsOf('hui-energy-distribution-card')[0];
  const nodes = dist ? [...dist.shadowRoot.querySelectorAll('.circle-container')].map((c) => ({ kind: [...c.classList].find((k) => k !== 'circle-container') || '', text: (c.innerText || '').replace(/\\s+/g, ' ').trim() })) : [];
  const flows = dist ? dist.shadowRoot.querySelectorAll('svg path').length : 0;
  const chartOf = (tag) => { const card = hostsOf(tag)[0]; if (!card) return null; const base = ha.deepAll('ha-chart-base', card)[0]; return base && base.chart ? base.chart.getOption() : null; };
  const usage = chartOf('hui-energy-usage-graph-card');
  const series = usage ? usage.series.map((s) => ({ id: String(s.id || ''), name: String(s.name || ''), stack: String(s.stack || ''), points: (s.data || []).map((d) => { const v = Array.isArray(d) ? d : d && d.value; return v ? [Number(v[0]), Number(v[1])] : null; }).filter(Boolean) })) : [];
  const detail = chartOf('hui-energy-devices-detail-graph-card');
  const detailTimes = detail ? detail.series.map((s) => (s.data || []).map((d) => { const v = Array.isArray(d) ? d : d && d.value; return v ? Number(v[0]) : null; }).filter((t) => t !== null)).filter((t) => t.length > 0) : [];
  const devicesChart = chartOf('hui-energy-devices-graph-card');
  const devices = devicesChart ? devicesChart.series.flatMap((s) => (s.data || []).map((d) => ({ type: s.type, id: String(d.id || d.name || ''), value: Array.isArray(d.value) ? Number(d.value[0]) : Number(d.value) }))) : [];
  const deviceNames = (() => { const card = hostsOf('hui-energy-devices-graph-card')[0]; return card && card._names ? card._names : null; })();
`;

// The cards show the period on screen once the grid bars all fall inside it:
// right after the period changes, they still hold the period before for a
// moment, and so do the totals.
const DATA_IN_PERIOD = `(() => {
  if (!period) return false;
  const inside = (t) => t >= period.start && t <= period.end;
  const grid = series.filter((s) => s.stack === 'usage' && s.id.endsWith('-from_grid'));
  if (grid.length > 0) return grid.every((s) => s.points.length > 0 && s.points.every((p) => inside(p[0])));
  // Devices only: their detail chart's bars.
  return detailTimes.every((times) => times.every(inside));
})()`;

interface Row extends JsonObject {
  name: string;
  energy: string;
}
interface Node extends JsonObject {
  kind: string;
  text: string;
}
interface Series extends JsonObject {
  id: string;
  name: string;
  stack: string;
  points: number[][];
}
interface Shown extends JsonObject {
  period: { start: number; end: number } | null;
  rows: Row[];
  nodes: Node[];
  flows: number;
  series: Series[];
  devices: { type: string; id: string; value: number }[];
}

async function dashboardNow(ctx: VerbContext, label: string, ready = `rows.length > 0 && ${DATA_IN_PERIOD}`): Promise<Shown> {
  const seen = await until<Shown>(ctx, `(ha) => { ${READ_DASHBOARD} return { done: ${ready}, period, rows, nodes, flows, series, devices }; }`, label, 20_000);
  if (!seen.data) throw new Error(`${label}: the Energy dashboard drew nothing`);
  return seen.data;
}

/** The Totals card's energy for the source named `name`. */
function totalOf(shown: Shown, name: string): number | null {
  const row = shown.rows.find((r) => r.name === name);
  return row ? amount(row.energy) : null;
}

/** The start of today and of whole days around it, in Home Assistant's time zone, as epoch ms. */
async function days(ctx: VerbContext): Promise<{ today: number; dayMs: number }> {
  return read<{ today: number; dayMs: number }>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant').hass;
      const zone = hass.locale.time_zone === 'server' ? hass.config.time_zone : Intl.DateTimeFormat().resolvedOptions().timeZone;
      const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
      // Midnight in that zone: the zone's offset now, applied to the date's UTC midnight.
      const utcMidnight = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day));
      const asZone = new Date(new Date(utcMidnight).toLocaleString('en-US', { timeZone: zone })).getTime();
      const asUtc = new Date(new Date(utcMidnight).toLocaleString('en-US', { timeZone: 'UTC' })).getTime();
      return { today: utcMidnight - (asZone - asUtc), dayMs: 86400000 };
    }`,
    "Work out today's start",
  );
}

/** Open the period picker on the date selection bar. */
async function openPeriodPicker(ctx: VerbContext): Promise<void> {
  const button = await markOne(ctx, `(ha, hostOf) => ha.deepAll('button[aria-label="Select time period"]', ha.deepAll('${PERIOD}').find(ha.visible) || document).filter(ha.visible).map((b) => hostOf(b, 'HA-ICON-BUTTON') || b).slice(0, 1)`, 'Find Select time period');
  await press(ctx, target(button), 'Open the time period');
  await waitFor(ctx, target('ha-list-item', { text: 'Today', within: 'date-range-picker' }), 'Wait for the periods');
}

/** Pick a preset period ("Yesterday", "This week") and wait for the dashboard to follow. */
async function pickPreset(ctx: VerbContext, preset: string): Promise<void> {
  const before = await dashboardNow(ctx, 'Note the period', 'true');
  await openPeriodPicker(ctx);
  await press(ctx, target('ha-list-item', { text: preset, within: 'date-range-picker' }), `Choose ${preset}`);
  const { open } = await read<{ open: boolean }>(ctx, `(ha) => ({ open: ha.deepAll('date-range-picker').some((p) => ha.deepAll('ha-list-item', p).some(ha.visible)) })`, 'Is the picker still open?');
  if (open) await press(ctx, target('ha-button', { text: 'Select', within: 'date-range-picker' }), 'Press Select');
  await until(ctx, `(ha) => { ${READ_DASHBOARD} return { done: !!period && period.start !== ${before.period?.start ?? 0} }; }`, `Wait for ${preset}`, 15_000);
}

/** Total energy for every whole day in [start, end) of the seeded meter, as the fixture wrote it. */
function seededWholeDays(meter: string, startMs: number, endMs: number, dayMs: number): number {
  return Math.round((endMs - startMs) / dayMs) * (DAILY[meter] ?? Number.NaN);
}


/** Choose the meter in the open dialog's `index`-th statistic picker (0 = first). */
async function pickMeterAt(ctx: VerbContext, dialog: string, index: number, meter: string): Promise<void> {
  const face = await markOne(
    ctx,
    `(ha) => {
      const host = ha.deepAll('${dialog}')[0];
      const picker = host ? ha.deepAll('ha-statistic-picker', host).filter(ha.visible)[${index}] : null;
      return picker ? ha.deepAll('ha-picker-field, ha-combo-box-item', picker).filter(ha.visible).slice(0, 1) : [];
    }`,
    `Find meter field ${index + 1}`,
  );
  await press(ctx, target(face), `Open meter field ${index + 1}`);
  await pickOption(ctx, meter);
}

// Page-side source: every validation message the energy settings show, with
// the entities listed under each.
const VALIDATION_TEXT = `(ha) => ha.deepAll('ha-energy-validation-result').filter(ha.visible).map((v) => (v.innerText || '') + ' ' + ha.deepAll('*', v).filter((e) => e.shadowRoot).map((e) => e.shadowRoot.textContent || '').join(' ')).join(' | ').replace(/\\s+/g, ' ')`;

/** The entity id behind a name, as the frontend holds it. */
async function entityIdNamed(ctx: VerbContext, name: string): Promise<string | null> {
  const { id } = await read<{ id: string | null }>(ctx, `() => { const found = Object.values(document.querySelector('home-assistant').hass.states).filter((s) => s.attributes.friendly_name === ${JSON.stringify(name)}); return { id: found.length === 1 ? found[0].entity_id : null }; }`, `Find ${name}`);
  return id;
}

// --- Right now: power, gas flow, water flow, and where the water goes ----------
//
// The fixture's flow sensors and water meters are template sensors in
// ha/config/ready/configuration.yaml ("Gas flow" 0.4 m³/h, "Water flow"
// 6 L/min, "House water meter", "Garden water meter", "Pool water meter");
// the demo's "Power consumption" reads 100 W. The water meters' past is
// seeded like the energy meters': per whole day the house uses 400 L, of
// which the garden takes 120 L and the pool 80 L.

/** The Now view's badges as drawn: power, gas flow and water flow. */
const NOW_BADGES = `(ha) => {
  // A badge draws its value inside nested shadow roots: gather all of it.
  const deepText = (node) => [...(node.shadowRoot ? node.shadowRoot.childNodes : []), ...node.childNodes].map((c) => (c.nodeType === 3 ? c.textContent : c.nodeType === 1 ? deepText(c) : '')).join(' ');
  // A badge host can read as hidden to ha.visible (its box is its child's).
  const read = (tag) => { const all = ha.deepAll(tag); const badge = all.find(ha.visible) || all[0]; return badge ? deepText(badge).replace(/\\s+/g, ' ').trim() : null; };
  const power = read('hui-power-total-badge');
  const gas = read('hui-gas-total-badge');
  const water = read('hui-water-total-badge');
  return { done: !!power && !!gas && !!water && /\\d/.test(power + gas + water), power, gas, water };
}`;

/** "6 L/min", "0.4 m³/h", "100 W" in a badge's text: the number before that unit. */
function readingIn(text: string | null, unit: string): number | null {
  if (!text) return null;
  const escaped = unit.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  const match = new RegExp(`(-?[\\d,]*\\.?\\d+)\\s*${escaped}`).exec(text);
  return match ? Number(match[1].replace(/,/g, '')) : null;
}

/** The water sankey's nodes and links (hui-water-sankey-card > ha-sankey-chart data). */
const WATER_SPLIT = `(ha) => {
  const card = ha.deepAll('hui-water-sankey-card').find(ha.visible);
  const chart = card ? ha.deepAll('ha-sankey-chart', card)[0] : null;
  const data = chart && chart.data ? chart.data : { nodes: [], links: [] };
  const nodes = data.nodes.map((n) => ({ id: String(n.id), label: String(n.label || ''), value: Number(n.value) }));
  const links = data.links.map((l) => ({ source: String(l.source), target: String(l.target), value: Number(l.value) }));
  return { done: nodes.length > 2, nodes, links };
}`;

interface FlowNode extends JsonObject {
  id: string;
  label: string;
  value: number;
}

export const verbs = {
  // --- Settings -------------------------------------------------------------

  // Add grid connection: the meter of energy imported, an optional display
  // name and an optional static price per kWh.
  async addGrid(ctx: VerbContext, body?: { meter?: string; name?: string; price?: string }): Promise<{ saved: boolean }> {
    if (!body?.meter) throw new Error('addGrid needs the meter');
    const { dialog } = await startAdding(ctx, 'grid');
    await pickMeter(ctx, dialog, 'Energy imported from grid', body.meter);
    if (body.name) await type(ctx, target(await dialogField(ctx, dialog, 'Display name')), body.name, 'Name the connection');
    if (body.price) {
      await press(ctx, target('ha-radio-option[value="number"]', { within: dialog }), 'Choose Use a static price');
      // A number field shows "0.30" as 0.3.
      await type(ctx, target(await dialogField(ctx, dialog, 'Price')), String(Number(body.price)), 'Type the price');
    }
    await capture(ctx, 'The grid connection before saving');
    return { saved: await saveDialog(ctx, dialog) };
  },

  async addSource(ctx: VerbContext, body?: { kind?: string; meter?: string; name?: string }): Promise<{ saved: boolean }> {
    if (!body?.kind || !body.meter) throw new Error('addSource needs the kind and the meter');
    const { dialog } = await startAdding(ctx, body.kind);
    const { label } = await read<{ label: string }>(ctx, `(ha) => { const host = ha.deepAll('${dialog}')[0]; const p = host ? ha.deepAll('ha-statistic-picker', host).find(ha.visible) : null; return { label: p ? String(p.label || '') : '' }; }`, 'Read the meter field');
    await pickMeter(ctx, dialog, label, body.meter);
    if (body.name) {
      const { named } = await read<{ named: boolean }>(ctx, `(ha) => { const host = ha.deepAll('${dialog}')[0]; return { named: !!host && ha.deepAll('ha-input', host).some((i) => ha.visible(i) && i.label === 'Display name') }; }`, 'Is there a display name?');
      if (named) await type(ctx, target(await dialogField(ctx, dialog, 'Display name')), body.name, 'Name it');
    }
    await capture(ctx, `The ${body.kind} before saving`);
    return { saved: await saveDialog(ctx, dialog) };
  },

  // The settings list each source by its name.
  async sourcesListed(ctx: VerbContext, body?: { names?: string; tab?: string }): Promise<{ lines: string[]; missing: string[]; listed: boolean }> {
    const names = String(body?.names ?? '').split('|').filter(Boolean);
    const lines = [...(await settingsLines(ctx, 'electricity')), ...(await settingsLines(ctx, 'gas'))];
    const missing = names.filter((n) => !lines.includes(n));
    return { lines: lines.slice(0, 60), missing, listed: names.length > 0 && missing.length === 0 };
  },

  // Every source and device goes: each row's delete, confirmed, on every tab.
  async clearAll(ctx: VerbContext): Promise<{ cleared: boolean; left: number }> {
    let left = 0;
    for (const tab of ['electricity', 'gas', 'water']) {
      await goto(ctx, `${CONFIG}/${tab}`, `Open the ${tab} settings`);
      await waitFor(ctx, target('ha-button', { textIncludes: 'Add' }), 'Wait for the energy settings', 20_000);
      for (let round = 0; round < 8; round += 1) {
        const { count } = await read<{ count: number }>(
          ctx,
          `(ha, hostOf) => ({ count: ha.deepAll('button[aria-label]', ha.deepAll('ha-config-energy').find(ha.visible) || document).filter((b) => ha.visible(b) && /^(Delete|Remove)( |$)/.test(b.getAttribute('aria-label')) && !/Electricity Maps/.test(b.getAttribute('aria-label'))).length })`,
          'Count what is left to remove',
        );
        if (count === 0) break;
        const remove = await markOne(
          ctx,
          `(ha, hostOf) => ha.deepAll('button[aria-label]', ha.deepAll('ha-config-energy').find(ha.visible) || document).filter((b) => ha.visible(b) && /^(Delete|Remove)( |$)/.test(b.getAttribute('aria-label')) && !/Electricity Maps/.test(b.getAttribute('aria-label'))).map((b) => hostOf(b, 'HA-ICON-BUTTON') || b).slice(0, 1)`,
          'Find the next thing to remove',
        );
        await press(ctx, target(remove), 'Remove it');
        await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Confirm');
        await until(ctx, `(ha) => ({ done: !ha.deepAll('dialog-box').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for it to go', 10_000);
      }
      const { count } = await read<{ count: number }>(
        ctx,
        `(ha) => ({ count: ha.deepAll('button[aria-label]', ha.deepAll('ha-config-energy').find(ha.visible) || document).filter((b) => ha.visible(b) && /^(Delete|Remove)( |$)/.test(b.getAttribute('aria-label')) && !/Electricity Maps/.test(b.getAttribute('aria-label'))).length })`,
        'Count what is left',
      );
      left += count;
    }
    return { cleared: left === 0, left };
  },

  // Grid consumption with its power sensor ("Type of power measurement":
  // one sensor), gas with its flow rate, water with its flow rate.
  async addLiveSensors(ctx: VerbContext, body?: { grid?: string; power?: string; gas?: string; gasFlow?: string; water?: string; waterFlow?: string }): Promise<{ grid: boolean; gas: boolean; water: boolean }> {
    const { grid, power, gas, gasFlow, water, waterFlow } = body ?? {};
    if (!grid || !power || !gas || !gasFlow || !water || !waterFlow) throw new Error('addLiveSensors needs grid, power, gas, gasFlow, water and waterFlow');
    // The settings are one per home: start from none, as the fixture does,
    // even after a run that stopped before clearing them.
    await verbs.clearAll(ctx);
    let dialog = (await startAdding(ctx, 'grid')).dialog;
    await pickMeter(ctx, dialog, 'Energy imported from grid', grid);
    await press(ctx, target('ha-radio-option[value="standard"]', { within: dialog }), 'Choose one power sensor');
    await pickMeter(ctx, dialog, 'Power measurement', power);
    await capture(ctx, 'The grid with its power sensor');
    const gridSaved = await saveDialog(ctx, dialog);
    dialog = (await startAdding(ctx, 'gas')).dialog;
    await pickMeter(ctx, dialog, 'Gas consumption', gas);
    await pickMeter(ctx, dialog, 'Gas flow rate', gasFlow);
    await capture(ctx, 'Gas with its flow rate');
    const gasSaved = await saveDialog(ctx, dialog);
    dialog = (await startAdding(ctx, 'water')).dialog;
    await pickMeter(ctx, dialog, 'Water consumption', water);
    await pickMeter(ctx, dialog, 'Water flow rate', waterFlow);
    await capture(ctx, 'Water with its flow rate');
    const waterSaved = await saveDialog(ctx, dialog);
    return { grid: gridSaved, gas: gasSaved, water: waterSaved };
  },

  // Water > Individual water devices > Add device, once per meter ("A|B").
  // With the house meter as the water source, each device is counted inside
  // it, so whatever they do not use is the house's own use.
  async addWaterDevices(ctx: VerbContext, body?: { meters?: string }): Promise<{ saved: number; allSaved: boolean; listed: boolean }> {
    const meters = String(body?.meters ?? '').split('|').filter(Boolean);
    if (meters.length === 0) throw new Error('addWaterDevices needs the meters, "A|B"');
    let saved = 0;
    for (const meter of meters) {
      const { dialog } = await startAdding(ctx, 'water device');
      await pickMeter(ctx, dialog, 'Device water consumption', meter);
      await capture(ctx, `The water device ${meter}`);
      if (await saveDialog(ctx, dialog)) saved += 1;
    }
    const lines = await settingsLines(ctx, 'water');
    return { saved, allSaved: saved === meters.length, listed: meters.every((m) => lines.includes(m)) };
  },

  // The Energy dashboard's Now view.
  async openNow(ctx: VerbContext): Promise<{ opened: boolean }> {
    await goto(ctx, '/energy/now', 'Open the Now view of the Energy dashboard');
    const seen = await until(ctx, NOW_BADGES, 'Wait for the live readings', 20_000);
    await capture(ctx, 'Energy, now');
    return { opened: seen.satisfied };
  },

  // The badges' readings, against what the sensors report.
  async nowShown(ctx: VerbContext): Promise<{ power: number | null; gasFlow: number | null; waterFlow: number | null; texts: string[]; matches: boolean }> {
    const seen = await until<{ power: string | null; gas: string | null; water: string | null }>(ctx, NOW_BADGES, 'Read the live readings', 10_000);
    const power = readingIn(seen.data?.power ?? null, 'W');
    const gasFlow = readingIn(seen.data?.gas ?? null, 'm³/h');
    const waterFlow = readingIn(seen.data?.water ?? null, 'L/min');
    await capture(ctx, 'The live readings');
    const texts = [seen.data?.power, seen.data?.gas, seen.data?.water].map((t) => String(t ?? ''));
    return { power, gasFlow, waterFlow, texts, matches: power === 100 && gasFlow === 0.4 && waterFlow === 6 };
  },

  // The dashboard's overview, today: where the power graph is.
  async openOverview(ctx: VerbContext): Promise<{ opened: boolean }> {
    await goto(ctx, '/energy/overview', 'Open the Energy dashboard overview');
    await waitFor(ctx, target(PERIOD), 'Wait for the Energy dashboard', 20_000);
    await capture(ctx, 'Energy overview, today');
    return { opened: true };
  },

  // The power graph's points inside today, as its chart holds them.
  async powerGraphToday(ctx: VerbContext): Promise<{ series: number; pointsToday: number; drawn: boolean }> {
    const { today, dayMs } = await days(ctx);
    const seen = await until<{ series: number; pointsToday: number }>(
      ctx,
      `(ha) => {
        const card = ha.deepAll('hui-power-sources-graph-card').find(ha.visible);
        const base = card ? ha.deepAll('ha-chart-base', card)[0] : null;
        const option = base && base.chart ? base.chart.getOption() : null;
        const series = option ? option.series : [];
        const inToday = (t) => t >= ${today} && t < ${today + dayMs};
        const pointsToday = series.reduce((n, s) => n + (s.data || []).filter((d) => { const v = Array.isArray(d) ? d : d && d.value; return v && inToday(Number(v[0])) && Number.isFinite(Number(v[1])); }).length, 0);
        return { done: pointsToday > 0, series: series.length, pointsToday };
      }`,
      'Read the power graph',
      20_000,
    );
    await capture(ctx, 'The power graph, today');
    return { series: seen.data?.series ?? 0, pointsToday: seen.data?.pointsToday ?? 0, drawn: seen.satisfied };
  },

  // The Water view, on a preset period ("yesterday").
  async openWater(ctx: VerbContext, body?: { period?: string }): Promise<{ opened: boolean; period: string }> {
    await goto(ctx, '/energy/water', 'Open the water use of the Energy dashboard');
    await waitFor(ctx, target(PERIOD), 'Wait for the Energy dashboard', 20_000);
    const period = body?.period ?? 'today';
    const presets: Record<string, string> = { yesterday: 'Yesterday', today: 'Today' };
    if (!presets[period]) throw new Error(`Unknown period "${period}"`);
    if (period !== 'today') await pickPreset(ctx, presets[period]);
    await capture(ctx, `Water, ${period}`);
    return { opened: true, period };
  },

  // The water flow chart: the house meter's water into the home, split into
  // each device and the rest ("untracked"), each the share the seeded day
  // gives it (garden 30 %, pool 20 %, the rest 50 % of 400 L).
  async waterSplit(ctx: VerbContext, body?: { source?: string; devices?: string }): Promise<{ nodes: FlowNode[]; source: number | null; devices: Record<string, number | null>; rest: number | null; addsUp: boolean; shares: boolean }> {
    const source = body?.source;
    const devices = String(body?.devices ?? '').split('|').filter(Boolean);
    if (!source || devices.length === 0) throw new Error('waterSplit needs the source and the devices, "A|B"');
    // The chart follows a new period a moment after the period bar does:
    // wait for it to show the seeded day's shares, or report what it shows.
    const settled = `(ha) => {
      const seen = (${WATER_SPLIT})(ha);
      const value = (label) => (seen.nodes.find((n) => n.label === label) || {}).value;
      const house = value(${JSON.stringify(source)});
      const first = value(${JSON.stringify(devices[0])});
      const second = value(${JSON.stringify(devices[1] ?? '')});
      const near = (v, want) => !!house && typeof v === 'number' && Math.abs(v / house - want) <= 0.005;
      return { ...seen, done: seen.done && near(first, 0.3) && near(second, 0.2) };
    }`;
    const seen = await until<{ nodes: FlowNode[]; links: { source: string; target: string; value: number }[] }>(ctx, settled, 'Read the water flow chart', 20_000);
    await capture(ctx, 'The water flow chart');
    const nodes = seen.data?.nodes ?? [];
    const valueOf = (label: string) => nodes.find((n) => n.label === label)?.value ?? null;
    const house = valueOf(source);
    const perDevice = Object.fromEntries(devices.map((d) => [d, valueOf(d)]));
    // The rest is the node that is neither the home, the source nor a device.
    const rest = nodes.find((n) => n.id !== 'home' && n.label !== source && !devices.includes(n.label))?.value ?? null;
    const parts = [...Object.values(perDevice), rest];
    const addsUp = house !== null && parts.every((v) => v !== null && v > 0) && Math.abs(parts.reduce<number>((t, v) => t + (v ?? 0), 0) - house) <= house * 0.001;
    const share = (v: number | null, want: number) => house !== null && v !== null && Math.abs(v / house - want) <= 0.005;
    const shares = share(perDevice[devices[0]], 0.3) && share(perDevice[devices[1]] ?? null, 0.2) && share(rest, 0.5);
    return { nodes, source: house, devices: perDevice, rest, addsUp, shares };
  },

  // --- Dashboard ------------------------------------------------------------

  // The Energy dashboard's Electricity view, on a period ("today" is its
  // default; "yesterday" and "this week" are its presets).
  async openDashboard(ctx: VerbContext, body?: { period?: string }): Promise<{ opened: boolean; period: string }> {
    await goto(ctx, '/energy/electricity', 'Open the Energy dashboard');
    await waitFor(ctx, target(PERIOD), 'Wait for the Energy dashboard', 20_000);
    await dashboardNow(ctx, 'Wait for the totals');
    const period = body?.period ?? 'today';
    const presets: Record<string, string> = { yesterday: 'Yesterday', 'this week': 'This week', today: 'Today' };
    if (period !== 'today') {
      if (!presets[period]) throw new Error(`Unknown period "${period}"`);
      await pickPreset(ctx, presets[period]);
    }
    await capture(ctx, `Energy, ${period}`);
    return { opened: true, period };
  },

  async switchPeriod(ctx: VerbContext, body?: { period?: string }): Promise<{ switched: boolean }> {
    const presets: Record<string, string> = { yesterday: 'Yesterday', 'this week': 'This week', today: 'Today' };
    const preset = presets[String(body?.period)];
    if (!preset) throw new Error(`Unknown period "${String(body?.period)}"`);
    await pickPreset(ctx, preset);
    await capture(ctx, `Energy, ${body?.period}`);
    return { switched: true };
  },

  // The Totals card for the period on screen: each meter's total, and they
  // agree with the bars of the usage graph. Notes them for later steps.
  async totalsShown(ctx: VerbContext, body?: { grid?: string; solar?: string; period?: string }): Promise<{ period: string; grid: number | null; solar: number | null; bars: number | null; consistent: boolean; inPeriod: boolean }> {
    if (!body?.grid || !body.solar) throw new Error('totalsShown needs the grid and solar meters');
    const shown = await dashboardNow(ctx, 'Read the totals');
    const { today, dayMs } = await days(ctx);
    const grid = totalOf(shown, body.grid);
    const solar = totalOf(shown, body.solar);
    const fromGrid = shown.series.find((s) => s.id.endsWith('-from_grid'));
    const bars = fromGrid ? fromGrid.points.reduce((sum, p) => sum + p[1], 0) : null;
    const period = shown.period;
    const wanted = body.period ?? 'today';
    let inPeriod = false;
    if (period) {
      if (wanted === 'today') inPeriod = period.start === today;
      if (wanted === 'yesterday') inPeriod = period.start === today - dayMs;
      if (wanted === 'this week') inPeriod = period.start <= today && today - period.start < 7 * dayMs && period.end > today;
    }
    ctx.state.set(`energyTotals:${wanted}`, JSON.stringify({ grid, solar, start: period?.start ?? null }));
    await capture(ctx, `Totals, ${wanted}`);
    return { period: wanted, grid, solar, bars, consistent: grid !== null && solar !== null && bars !== null && Math.abs(bars - grid) <= ROUNDING, inPeriod };
  },

  // This week's totals: every whole day before today at the seeded daily
  // total, plus today's (as the dashboard showed it for today).
  async weekTotals(ctx: VerbContext, body?: { grid?: string; solar?: string }): Promise<{ grid: number | null; solar: number | null; expectedGrid: number; expectedSolar: number; matches: boolean }> {
    if (!body?.grid || !body.solar) throw new Error('weekTotals needs the grid and solar meters');
    const shown = await dashboardNow(ctx, 'Read the week');
    const { today, dayMs } = await days(ctx);
    const todays = JSON.parse(String(ctx.state.get('energyTotals:today') ?? '{}')) as { grid?: number; solar?: number };
    const start = shown.period?.start ?? today;
    const expectedGrid = seededWholeDays(body.grid, start, today, dayMs) + (todays.grid ?? Number.NaN);
    const expectedSolar = seededWholeDays(body.solar, start, today, dayMs) + (todays.solar ?? Number.NaN);
    const grid = totalOf(shown, body.grid);
    const solar = totalOf(shown, body.solar);
    await capture(ctx, 'Totals, this week');
    return {
      grid,
      solar,
      expectedGrid,
      expectedSolar,
      matches: grid !== null && solar !== null && Math.abs(grid - expectedGrid) <= ROUNDING * 2 && Math.abs(solar - expectedSolar) <= ROUNDING * 2,
    };
  },

  // The period picker: the day `from` days ago, then the day `to` days ago, Select.
  async pickRange(ctx: VerbContext, body?: { from?: string; to?: string }): Promise<{ picked: boolean }> {
    const from = Number(body?.from);
    const to = Number(body?.to);
    if (!Number.isInteger(from) || !Number.isInteger(to)) throw new Error('pickRange needs whole days ago');
    const { today, dayMs } = await days(ctx);
    const before = await dashboardNow(ctx, 'Note the period', 'true');
    await openPeriodPicker(ctx);
    for (const ago of [from, to]) {
      const label = new Date(today - ago * dayMs + dayMs / 2).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
      // A day of last month is a page back.
      const { shown } = await read<{ shown: boolean }>(ctx, `(ha) => ({ shown: ha.deepAll('button[aria-label=${JSON.stringify(label)}]', ha.deepAll('date-range-picker')[0] || document).some(ha.visible) })`, `Is ${label} shown?`);
      if (!shown) await press(ctx, target('button[aria-label="Back"]', { within: 'date-range-picker' }), 'Show the month before');
      await press(ctx, target(`button[aria-label="${label}"]`, { within: 'date-range-picker' }), `Pick ${label}`);
    }
    await press(ctx, target('ha-button', { text: 'Select', within: 'date-range-picker' }), 'Press Select');
    const picked = await until(
      ctx,
      `(ha) => { ${READ_DASHBOARD} return { done: !!period && period.start === ${today - from * dayMs} && period.start !== ${before.period?.start ?? 0} }; }`,
      'Wait for the dashboard to show that range',
      15_000,
    );
    ctx.state.set('energyRange', JSON.stringify({ start: today - from * dayMs, days: from - to + 1 }));
    await capture(ctx, 'Energy, the picked range');
    return { picked: picked.satisfied };
  },

  // Exactly the picked whole days: the Totals card shows the seeded daily
  // totals times the number of days.
  async rangeTotals(ctx: VerbContext, body?: { grid?: string; solar?: string }): Promise<{ grid: number | null; solar: number | null; expectedGrid: number; expectedSolar: number; samePeriod: boolean; exact: boolean }> {
    if (!body?.grid || !body.solar) throw new Error('rangeTotals needs the grid and solar meters');
    const range = JSON.parse(String(ctx.state.get('energyRange') ?? '{}')) as { start?: number; days?: number };
    const shown = await dashboardNow(ctx, 'Read the totals');
    const grid = totalOf(shown, body.grid);
    const solar = totalOf(shown, body.solar);
    const expectedGrid = (range.days ?? Number.NaN) * DAILY[body.grid];
    const expectedSolar = (range.days ?? Number.NaN) * DAILY[body.solar];
    await capture(ctx, 'Totals for the range');
    return {
      grid,
      solar,
      expectedGrid,
      expectedSolar,
      samePeriod: shown.period?.start === range.start,
      exact: grid !== null && solar !== null && Math.abs(grid - expectedGrid) <= ROUNDING && Math.abs(solar - expectedSolar) <= ROUNDING,
    };
  },

  // Leave through the sidebar (Overview) and come back through it (Energy):
  // the app stays loaded, as a person moving around it.
  async leaveAndComeBack(ctx: VerbContext): Promise<{ back: boolean }> {
    const sidebar = (href: string, name: string) => markOne(ctx, `(ha) => ha.deepAll('a[href="${href}"]', ha.deepAll('ha-sidebar')[0] || document).filter(ha.visible).slice(0, 1)`, `Find ${name} in the sidebar`);
    await press(ctx, target(await sidebar('/home', 'Overview')), 'Go to the Overview');
    await until(ctx, `() => ({ done: location.pathname.startsWith('/home') })`, 'Wait for the Overview', 15_000);
    await press(ctx, target(await sidebar('/energy', 'Energy')), 'Come back to Energy');
    await until(ctx, `() => ({ done: location.pathname.startsWith('/energy') })`, 'Wait for Energy', 15_000);
    await waitFor(ctx, target(PERIOD), 'Wait for the Energy dashboard', 20_000);
    return { back: true };
  },

  // The flow card: grid, solar and home each with an amount, the flows drawn
  // between them, and the home's amount is what came from the grid and the sun.
  async flowsShown(ctx: VerbContext): Promise<{ nodes: Node[]; flows: number; drawn: boolean; addsUp: boolean; matchesTotals: boolean }> {
    const shown = await dashboardNow(ctx, 'Read the energy flows', `(rows.length > 0 && nodes.some((n) => n.kind === 'home')) && ${DATA_IN_PERIOD}`);
    const node = (kind: string) => amount(shown.nodes.find((n) => n.kind === kind)?.text ?? '');
    const grid = node('grid');
    const solar = node('solar');
    const home = node('home');
    await capture(ctx, 'Where the energy flowed');
    const totals = shown.rows.filter((r) => /total$/i.test(r.name)).map((r) => ({ name: r.name, value: amount(r.energy) }));
    const gridTotal = totals.find((t) => t.name === 'Grid total')?.value ?? null;
    const solarTotal = totals.find((t) => t.name === 'Solar total')?.value ?? null;
    return {
      nodes: shown.nodes,
      flows: shown.flows,
      drawn: grid !== null && solar !== null && home !== null && shown.flows > 0,
      addsUp: grid !== null && solar !== null && home !== null && Math.abs(home - (grid + solar)) <= ROUNDING * 2,
      matchesTotals: grid !== null && solar !== null && gridTotal !== null && solarTotal !== null && Math.abs(grid - gridTotal) <= ROUNDING && Math.abs(solar - solarTotal) <= ROUNDING,
    };
  },

  // The usage graph stacks each hour's bar from the bottom up in the order of
  // its series: the solar the home used must come before (below) the energy
  // taken from the grid, in hours that have both.
  async solarBelowGrid(ctx: VerbContext): Promise<{ order: string[]; sharedHours: number; below: boolean }> {
    const shown = await dashboardNow(ctx, 'Read the usage graph', `(series.some((s) => s.id.endsWith('-used_solar') && s.points.length > 0)) && ${DATA_IN_PERIOD}`);
    const stacked = shown.series.filter((s) => s.stack === 'usage' && s.points.length > 0);
    const solar = stacked.findIndex((s) => s.id.endsWith('-used_solar'));
    const grid = stacked.findIndex((s) => s.id.endsWith('-from_grid'));
    const shared = solar >= 0 && grid >= 0 ? stacked[solar].points.filter((p) => p[1] > 0 && stacked[grid].points.some((q) => q[0] === p[0] && q[1] > 0)).length : 0;
    await capture(ctx, 'The usage graph');
    return { order: stacked.map((s) => s.name), sharedHours: shared, below: solar >= 0 && grid >= 0 && solar < grid && shared > 0 };
  },

  // The date bar's overflow menu > Compare data.
  async compare(ctx: VerbContext): Promise<{ comparing: boolean }> {
    const menu = await markOne(ctx, `(ha, hostOf) => ha.deepAll('ha-icon-button[slot="trigger"], button[aria-label="Overflow menu"]', ha.deepAll('${PERIOD}').find(ha.visible) || document).filter(ha.visible).map((b) => hostOf(b, 'HA-ICON-BUTTON') || b).slice(0, 1)`, 'Find the date bar menu');
    await press(ctx, target(menu), 'Open the date bar menu');
    await press(ctx, target('ha-dropdown-item', { textIncludes: 'Compare', within: PERIOD }), 'Choose Compare data');
    const comparing = await until(ctx, `(ha) => { ${READ_DASHBOARD} return { done: series.some((s) => s.stack === 'compare' && s.points.some((p) => p[1] > 0)) }; }`, 'Wait for the week before to draw', 20_000);
    await capture(ctx, 'Comparing with the period before');
    return { comparing: comparing.satisfied };
  },

  // The usage graph draws this period and the one before side by side, each
  // with the seeded use; the compare card names the period it compares with.
  async comparedSideBySide(ctx: VerbContext): Promise<{ thisWeek: number; weekBefore: number; note: string; sideBySide: boolean }> {
    const shown = await dashboardNow(ctx, 'Read the comparison', `(series.some((s) => s.stack === 'compare' && s.points.length > 0)) && ${DATA_IN_PERIOD}`);
    const sum = (stack: string) => shown.series.filter((s) => s.stack === stack && s.id.includes('from_grid')).reduce((t, s) => t + s.points.reduce((u, p) => u + p[1], 0), 0);
    const thisWeek = Math.round(sum('usage') * 100) / 100;
    const weekBefore = Math.round(sum('compare') * 100) / 100;
    const { note } = await read<{ note: string }>(ctx, `(ha) => { const card = ha.deepAll('hui-energy-compare-card').find(ha.visible); return { note: card ? (card.shadowRoot.textContent || '').replace(/\\s+/g, ' ').trim() : '' }; }`, 'Read the compare card');
    await capture(ctx, 'This week next to the week before');
    // The week before is seven whole seeded days of grid use.
    // This week includes today, whose hours after the fixture's seed are the
    // recorder's own (the demo meter's first compiled hour can step far below
    // the seeded sum): only the week before, all whole seeded days, is
    // checked by amount.
    const drawnThisWeek = shown.series.some((s) => s.stack === 'usage' && s.id.endsWith('-from_grid') && s.points.length > 0);
    return { thisWeek, weekBefore, note, sideBySide: drawnThisWeek && Math.abs(weekBefore - 7 * DAILY['Total energy 1']) <= ROUNDING * 2 && /comparing the period/.test(note) };
  },

  // The individual devices chart: each device's total, biggest first.
  async devicesRanked(ctx: VerbContext, body?: { first?: string; second?: string; firstMeter?: string; secondMeter?: string }): Promise<{ devices: { id: string; value: number }[]; firstMost: boolean; totals: boolean }> {
    if (!body?.firstMeter || !body.secondMeter) throw new Error('devicesRanked needs both meters');
    const shown = await dashboardNow(ctx, 'Read the devices chart', `devices.length >= 2 && ${DATA_IN_PERIOD}`);
    const ids = await read<{ ids: Record<string, string> }>(ctx, `() => { const states = document.querySelector('home-assistant').hass.states; const ids = {}; for (const s of Object.values(states)) ids[s.attributes.friendly_name] = s.entity_id; return { ids }; }`, 'Find the meters');
    const first = shown.devices.find((d) => d.id === ids.ids[body.firstMeter!]);
    const second = shown.devices.find((d) => d.id === ids.ids[body.secondMeter!]);
    await capture(ctx, 'Individual devices');
    return {
      devices: shown.devices.map((d) => ({ id: d.id, value: Math.round(d.value * 100) / 100 })),
      firstMost: !!first && !!second && shown.devices.indexOf(first) < shown.devices.indexOf(second) && first.value > second.value,
      totals: !!first && !!second && Math.abs(first.value - DAILY[body.firstMeter!]) <= ROUNDING && Math.abs(second.value - DAILY[body.secondMeter!]) <= ROUNDING,
    };
  },

  // The devices chart's "Change chart type" until it draws a pie: one slice per device.
  async devicesAsPie(ctx: VerbContext): Promise<{ pie: boolean; slices: number }> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { type } = await read<{ type: string }>(ctx, `(ha) => { ${READ_DASHBOARD} return { type: devices.length ? devices[0].type : '' }; }`, 'Which chart is it?');
      if (type === 'pie') break;
      const toggle = await markOne(ctx, `(ha, hostOf) => ha.deepAll('button[aria-label="Change chart type"]', ha.deepAll('hui-energy-devices-graph-card').find(ha.visible) || document).filter(ha.visible).map((b) => hostOf(b, 'HA-ICON-BUTTON') || b).slice(0, 1)`, 'Find Change chart type');
      await press(ctx, target(toggle), 'Change the chart type');
    }
    const pie = await until<{ slices: number }>(ctx, `(ha) => { ${READ_DASHBOARD} const slices = devices.filter((d) => d.type === 'pie' && d.value > 0).length; return { done: slices >= 2, slices }; }`, 'Wait for the pie', 10_000);
    await capture(ctx, 'The devices as a pie');
    return { pie: pie.satisfied, slices: pie.data?.slices ?? 0 };
  },

  // --- Energy settings: a battery, a device from power, a sensor HA flags ----

  // A battery of this run's own: two Template sensors (energy in and out,
  // kWh, total increasing), tagged per run. The fixture's two energy meters
  // are taken by the grid and the solar panels, and HA lets one meter serve
  // one source only.
  async batteryMeters(ctx: VerbContext, body?: { battery?: string }): Promise<{ made: boolean }> {
    if (!body?.battery) throw new Error('batteryMeters needs the battery');
    const runTag = tag();
    const made: boolean[] = [];
    for (const way of ['charged', 'discharged']) {
      const meter = await makeTemplate(ctx, { kind: 'Sensor', name: `${body.battery} ${way} ${runTag}`, state: '0', deviceClass: 'Energy', unit: 'kWh', stateClass: 'Total increasing' });
      ctx.state.set(`meter:${body.battery}:${way}`, meter.name);
      made.push(meter.created);
    }
    return { made: made.every(Boolean) };
  },

  // Add battery system: energy charged into it, energy discharged from it,
  // its display name.
  async addBattery(ctx: VerbContext, body?: { battery?: string }): Promise<{ saved: boolean }> {
    if (!body?.battery) throw new Error('addBattery needs the battery');
    const { dialog } = await startAdding(ctx, 'battery');
    await pickMeterAt(ctx, dialog, 0, remembered(ctx, `meter:${body.battery}:charged`));
    await pickMeterAt(ctx, dialog, 1, remembered(ctx, `meter:${body.battery}:discharged`));
    await type(ctx, target(await dialogField(ctx, dialog, 'Display name')), body.battery, 'Name the battery');
    await capture(ctx, 'The battery before saving');
    return { saved: await saveDialog(ctx, dialog) };
  },

  // The energy settings list each source under its display name.
  async configured(ctx: VerbContext, body?: { grid?: string; solar?: string; battery?: string; gas?: string }): Promise<{ missing: string[]; listed: boolean }> {
    const names = [body?.grid, body?.solar, body?.battery, body?.gas].filter((n): n is string => !!n);
    const lines = [...(await settingsLines(ctx, 'electricity')), ...(await settingsLines(ctx, 'gas'))];
    const missing = names.filter((n) => !lines.some((l) => l === n || l.startsWith(`${n} `)));
    return { missing, listed: names.length === 4 && missing.length === 0 };
  },

  // The Energy dashboard (yesterday) draws the grid, the solar panels, the
  // battery and the gas, and yesterday's seeded amounts for the meters that
  // have a past: 12 kWh from the grid, 8 kWh of solar, 3.6 m³ of gas.
  async allSourcesOnDashboard(ctx: VerbContext): Promise<{ kinds: string[]; drawn: boolean; grid: number | null; solar: number | null; gas: number | null; seededAmounts: boolean }> {
    await goto(ctx, '/energy/overview', 'Open the Energy dashboard');
    await waitFor(ctx, target(PERIOD), 'Wait for the Energy dashboard', 20_000);
    await dashboardNow(ctx, 'Wait for the totals');
    await pickPreset(ctx, 'Yesterday');
    const shown = await dashboardNow(ctx, 'Read the flows', `['grid', 'solar', 'battery', 'gas'].every((k) => nodes.some((n) => n.kind === k)) && ${DATA_IN_PERIOD}`);
    const node = (kind: string) => amount(shown.nodes.find((n) => n.kind === kind)?.text ?? '');
    const grid = node('grid');
    const solar = node('solar');
    const gas = node('gas');
    await capture(ctx, 'Every source on the Energy dashboard');
    const kinds = shown.nodes.map((n) => n.kind);
    return {
      kinds,
      drawn: ['grid', 'solar', 'battery', 'gas'].every((k) => kinds.includes(k)),
      grid,
      solar,
      gas,
      seededAmounts: grid !== null && solar !== null && gas !== null && Math.abs(grid - DAILY['Total energy 1']) <= ROUNDING && Math.abs(solar - DAILY['Total energy 2']) <= ROUNDING && Math.abs(gas - DAILY['Total gas 1']) <= ROUNDING,
    };
  },

  // A device that only reports power: a Template sensor (power, W,
  // measurement), tagged per run.
  async powerOnlyDevice(ctx: VerbContext, body?: { device?: string }): Promise<{ made: boolean }> {
    if (!body?.device) throw new Error('powerOnlyDevice needs the device');
    const meter = await makeTemplate(ctx, { kind: 'Sensor', name: `${body.device} power ${tag()}`, state: '120', deviceClass: 'Power', unit: 'W', stateClass: 'Measurement' });
    ctx.state.set(`power:${body.device}`, meter.name);
    return { made: meter.created };
  },

  // Add device: its power sensor only, its display name, Save. Whatever
  // Home Assistant answers is left on screen for the next step.
  async addDeviceFromPower(ctx: VerbContext, body?: { device?: string }): Promise<{ saved: boolean }> {
    if (!body?.device) throw new Error('addDeviceFromPower needs the device');
    const { dialog } = await startAdding(ctx, 'device');
    await pickMeter(ctx, dialog, 'Device power consumption', remembered(ctx, `power:${body.device}`));
    await type(ctx, target(await dialogField(ctx, dialog, 'Display name')), body.device, 'Name the device');
    await press(ctx, target('ha-button', { text: 'Save', within: dialog }), 'Press Save');
    return { saved: true };
  },

  // Home Assistant asks whether to create an energy sensor that calculates
  // the energy from the device's power.
  async offerShown(ctx: VerbContext): Promise<{ offered: boolean; offer: string }> {
    const offer = await until<{ text: string }>(
      ctx,
      `(ha) => { const box = ha.deepAll('dialog-box').find((d) => ha.deepAll('ha-button', d).some(ha.visible)); const text = box ? ((box.shadowRoot ? box.shadowRoot.textContent : '') || box.textContent || '').replace(/\\s+/g, ' ').trim() : ''; return { done: /calculates the energy from/.test(text), text }; }`,
      'Wait for Home Assistant to offer an energy sensor',
      15_000,
    );
    await capture(ctx, 'The offer');
    return { offered: offer.satisfied, offer: (offer.data?.text ?? '').slice(0, 300) };
  },

  async acceptOffer(ctx: VerbContext): Promise<{ accepted: boolean }> {
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Accept');
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('dialog-box, ${DIALOGS.device.dialog}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for Home Assistant to save the device', 20_000);
    return { accepted: closed.satisfied };
  },

  async deviceTracked(ctx: VerbContext, body?: { device?: string }): Promise<{ tracked: boolean }> {
    if (!body?.device) throw new Error('deviceTracked needs the device');
    const lines = await settingsLines(ctx, 'electricity');
    return { tracked: lines.some((l) => l === body.device) };
  },

  // The Energy dashboard's devices chart has the device, counted by the
  // energy sensor Home Assistant made for it ("<device> energy").
  async deviceInChart(ctx: VerbContext, body?: { device?: string }): Promise<{ sensor: string | null; inChart: boolean }> {
    if (!body?.device) throw new Error('deviceInChart needs the device');
    await goto(ctx, '/energy/electricity', 'Open the Energy dashboard');
    await waitFor(ctx, target(PERIOD), 'Wait for the Energy dashboard', 20_000);
    const sensor = await entityIdNamed(ctx, `${body.device} energy`);
    const seen = await until(ctx, `(ha) => { ${READ_DASHBOARD} return { done: devices.some((d) => d.id === ${JSON.stringify(sensor)}) }; }`, 'Wait for the devices chart', 20_000);
    await capture(ctx, 'The devices chart');
    return { sensor, inChart: !!sensor && seen.satisfied };
  },

  // The sensors this run made for the device go: its energy sensor and its power sensor.
  async removeDeviceSensors(ctx: VerbContext, body?: { device?: string }): Promise<{ removed: boolean }> {
    if (!body?.device) throw new Error('removeDeviceSensors needs the device');
    const energy = await deleteEntity(ctx, `${body.device} energy`);
    const power = await deleteEntity(ctx, remembered(ctx, `power:${body.device}`));
    return { removed: energy && power };
  },

  async removeMeters(ctx: VerbContext, body?: { battery?: string }): Promise<{ removed: boolean }> {
    if (!body?.battery) throw new Error('removeMeters needs the battery');
    const charged = await deleteEntity(ctx, remembered(ctx, `meter:${body.battery}:charged`));
    const discharged = await deleteEntity(ctx, remembered(ctx, `meter:${body.battery}:discharged`));
    return { removed: charged && discharged };
  },

  // A meter the Energy dashboard cannot use yet: a Template sensor (energy,
  // kWh, total increasing) reading below zero.
  async negativeMeter(ctx: VerbContext, body?: { meter?: string }): Promise<{ made: boolean }> {
    if (!body?.meter) throw new Error('negativeMeter needs the meter');
    const meter = await makeTemplate(ctx, { kind: 'Sensor', name: `${body.meter} ${tag()}`, state: '-5', deviceClass: 'Energy', unit: 'kWh', stateClass: 'Total increasing' });
    ctx.state.set(`meter:${body.meter}`, meter.name);
    return { made: meter.created };
  },

  async addGridMeter(ctx: VerbContext, body?: { meter?: string }): Promise<{ saved: boolean }> {
    if (!body?.meter) throw new Error('addGridMeter needs the meter');
    return verbs.addGrid(ctx, { meter: remembered(ctx, `meter:${body.meter}`) });
  },

  // The energy settings say why: the meter reads below zero where it must not.
  async toldWhy(ctx: VerbContext, body?: { meter?: string }): Promise<{ message: string; told: boolean }> {
    if (!body?.meter) throw new Error('toldWhy needs the meter');
    await settingsLines(ctx, 'electricity');
    const id = await entityIdNamed(ctx, remembered(ctx, `meter:${body.meter}`));
    const seen = await until<{ text: string }>(
      ctx,
      `(ha) => { const text = (${VALIDATION_TEXT})(ha); return { done: /negative state/i.test(text) && text.includes(${JSON.stringify(id ?? '')}), text }; }`,
      'Wait for the energy settings to say what is wrong',
      15_000,
    );
    await capture(ctx, 'What the energy settings say');
    return { message: (seen.data?.text ?? '').slice(0, 400), told: seen.satisfied };
  },

  // Fix it as the message says: its Template options, a reading above zero.
  async fixMeter(ctx: VerbContext, body?: { meter?: string }): Promise<{ fixed: boolean }> {
    if (!body?.meter) throw new Error('fixMeter needs the meter');
    const fixed = await changeTemplateState(ctx, remembered(ctx, `meter:${body.meter}`), '5', '5');
    return { fixed: fixed.changed };
  },

  // The grid lists the meter and the energy settings report nothing about it
  // any more. A meter made minutes ago also reads "statistics not defined"
  // until the recorder's next five-minute pass, so this looks again until then.
  async meterAccepted(ctx: VerbContext, body?: { meter?: string }): Promise<{ listed: boolean; message: string; clean: boolean }> {
    if (!body?.meter) throw new Error('meterAccepted needs the meter');
    const name = remembered(ctx, `meter:${body.meter}`);
    let lines = await settingsLines(ctx, 'electricity');
    const id = await entityIdNamed(ctx, name);
    let message = '';
    let clean = false;
    // The settings check the meters when they open; reopen them until the
    // recorder's pass has run.
    for (let look = 0; look < 8 && !clean; look += 1) {
      if (look > 0) lines = await settingsLines(ctx, 'electricity');
      const seen = await until<{ text: string }>(
        ctx,
        `(ha) => { const text = (${VALIDATION_TEXT})(ha); return { done: !text.includes(${JSON.stringify(id ?? '')}), text }; }`,
        'Wait for the energy settings to report nothing about it',
        45_000,
      );
      message = seen.data?.text ?? '';
      clean = seen.satisfied;
    }
    await capture(ctx, 'The energy settings after the fix');
    return { listed: lines.includes(name), message: message.slice(0, 300), clean };
  },

  async removeMeter(ctx: VerbContext, body?: { meter?: string }): Promise<{ removed: boolean }> {
    if (!body?.meter) throw new Error('removeMeter needs the meter');
    return { removed: await deleteEntity(ctx, remembered(ctx, `meter:${body.meter}`)) };
  },
};


export const verbsMeta = {
  addLiveSensors: { title: 'Add the power, gas flow and water flow sensors' },
  addWaterDevices: { title: 'Track water meters as water devices' },
  openNow: { title: 'Open the Now view' },
  nowShown: { title: 'Read the live power, gas and water flow' },
  openOverview: { title: 'Open the Energy overview' },
  powerGraphToday: { title: "Read today's power graph" },
  openWater: { title: 'Open the water use' },
  waterSplit: { title: 'Read where the water goes' },
  addGrid: { title: 'Add a grid connection' },
  addSource: { title: 'Add an energy source' },
  sourcesListed: { title: 'Read the energy settings' },
  clearAll: { title: 'Clear the energy settings' },
  openDashboard: { title: 'Open the Energy dashboard' },
  switchPeriod: { title: 'Switch the period' },
  totalsShown: { title: 'Read the totals' },
  weekTotals: { title: "Read the week's totals" },
  pickRange: { title: 'Pick a range of days' },
  rangeTotals: { title: "Read the range's totals" },
  leaveAndComeBack: { title: 'Leave Energy and come back' },
  flowsShown: { title: 'Read where the energy flowed' },
  solarBelowGrid: { title: 'Read how the usage bars stack' },
  compare: { title: 'Compare with the period before' },
  comparedSideBySide: { title: 'Read the comparison' },
  devicesRanked: { title: 'Read the devices chart' },
  devicesAsPie: { title: 'Show the devices as a pie' },
  batteryMeters: { title: "A battery's meters" },
  addBattery: { title: 'Add a battery system' },
  configured: { title: 'Read the energy sources' },
  allSourcesOnDashboard: { title: 'Read every source on the dashboard' },
  powerOnlyDevice: { title: 'A device that only reports power' },
  addDeviceFromPower: { title: 'Add a device from its power sensor' },
  acceptOffer: { title: 'Accept the energy sensor' },
  deviceTracked: { title: 'Find the tracked device' },
  deviceInChart: { title: 'Find the device in the chart' },
  removeDeviceSensors: { title: "Remove the device's sensors" },
  removeMeters: { title: "Remove the battery's meters" },
  negativeMeter: { title: 'A meter reading below zero' },
  addGridMeter: { title: 'Add the meter as the grid' },
  offerShown: { title: 'Read the offer' },
  toldWhy: { title: 'Read why it cannot be used' },
  fixMeter: { title: 'Fix the meter' },
  meterAccepted: { title: 'Read that the meter is accepted' },
  removeMeter: { title: 'Remove the meter' },
};
