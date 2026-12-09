import type { JsonObject, VerbContext } from '@sageox/attest';

import { verbs as energyVerbs } from './energy.js';
import { capture, goto, key, press, read, target, type, until, waitFor } from './home.js';
import { markOne, pickOption, remembered } from './more-info.js';

// Energy accounting from the Home Assistant docs: devices nested under a
// breaker, a whole-home meter, an export-only grid connection.
//
// The meters here are "external" statistics seeded by scripts/ha-fixture.mjs
// (no entity behind them), kWh per whole day: "Workshop breaker" 12.0,
// "Table saw" 4.8, "Whole-home meter" 30.0, "Low home meter" 4.8,
// "Inverter export" 2.0. With the fixture's "Total energy 1" (12 kWh grid)
// and "Total energy 2" (8 kWh solar) every number is exact on a whole day.

const CONFIG = '/config/energy/electricity';
const DEVICE_DIALOG = 'dialog-energy-device-settings';
const HOME_DIALOG = 'dialog-energy-home-settings';
const GRID_DIALOG = 'dialog-energy-grid-settings';
const SOLAR_DIALOG = 'dialog-energy-solar-settings';
const CUSTOMIZE_DIALOG = 'dialog-energy-customise';
// The sections of Customize cards by the dashboard tab they feed, and the
// switches (data-card-key = <tab>.<card>) the scenarios name.
const SECTION_VIEWS: Record<string, string> = { Overview: 'overview', Electricity: 'electricity', Gas: 'gas', Water: 'water', Now: 'now' };
const CARD_KEYS: Record<string, string> = { 'Grid energy balance': 'electricity.energy-grid-balance', 'Energy distribution': 'electricity.energy-distribution' };
const PERIOD = 'hui-energy-period-selector';
const ROUNDING = 0.051;

// What the chart and cards print, read page-side from the period on screen.
const READ = `
  const hostsOf = (tag) => ha.deepAll(tag).filter(ha.visible);
  const selector = hostsOf('${PERIOD}')[0];
  const period = selector && selector._startDate ? { start: new Date(selector._startDate).getTime(), end: new Date(selector._endDate).getTime() } : null;
  const dist = hostsOf('hui-energy-distribution-card')[0];
  const nodes = dist ? [...dist.shadowRoot.querySelectorAll('.circle-container')].map((c) => ({ kind: [...c.classList].find((k) => k !== 'circle-container') || '', text: (c.innerText || '').replace(/\\s+/g, ' ').trim() })) : [];
  const devicesCard = hostsOf('hui-energy-devices-graph-card')[0];
  const base = devicesCard ? ha.deepAll('ha-chart-base', devicesCard)[0] : null;
  const option = base && base.chart ? base.chart.getOption() : null;
  const devices = option ? option.series.flatMap((s) => (s.data || []).map((d) => ({ type: s.type, id: String(d.id || d.name || ''), value: Array.isArray(d.value) ? Number(d.value[0]) : Number(d.value) }))) : [];
  const table = hostsOf('hui-energy-sources-table-card')[0];
  const rows = table ? [...table.shadowRoot.querySelectorAll('tr')].map((tr) => [...tr.children].map((td) => (td.innerText || '').trim())).filter((r) => r.length > 2 && r[1] && r[1] !== 'Source').map((r) => ({ name: r[1], energy: r[2] })) : [];
`;

interface Shown extends JsonObject {
  period: { start: number; end: number } | null;
  nodes: { kind: string; text: string }[];
  devices: { type: string; id: string; value: number }[];
  rows: { name: string; energy: string }[];
}

/** "1.5 kWh", "12 kWh", "1,234.5 kWh" as a number of kWh. */
function amount(text: string): number | null {
  const match = /(-?[\d,]*\.?\d+)\s*(kWh|MWh|Wh)/.exec(text);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ''));
  return match[2] === 'MWh' ? value * 1000 : match[2] === 'Wh' ? value / 1000 : value;
}

const close = (a: number | null, b: number): boolean => a !== null && Math.abs(a - b) <= ROUNDING;

/** The meter picker labeled `label` in the open dialog: open it and choose `meter` by name. */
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

async function saveDialog(ctx: VerbContext, dialog: string): Promise<boolean> {
  await press(ctx, target('ha-button', { text: 'Save', within: dialog }), 'Press Save');
  const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${dialog}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for Home Assistant to save', 15_000);
  return closed.satisfied;
}

async function cancelDialog(ctx: VerbContext, dialog: string): Promise<void> {
  await press(ctx, target('ha-button', { text: 'Cancel', within: dialog }), 'Press Cancel');
  await until(ctx, `(ha) => ({ done: !ha.deepAll('${dialog}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for the form to close', 10_000);
}

async function openSettings(ctx: VerbContext): Promise<void> {
  await goto(ctx, CONFIG, 'Open the energy settings');
  await waitFor(ctx, target('ha-button', { textIncludes: 'Add' }), 'Wait for the energy settings', 20_000);
}

async function pressAdd(ctx: VerbContext, label: string, dialog: string): Promise<void> {
  await openSettings(ctx);
  const add = target('ha-button', { text: label });
  await waitFor(ctx, add, `Wait for ${label}`, 20_000);
  await press(ctx, add, `Press ${label}`);
  await waitFor(ctx, target('ha-statistic-picker', { within: dialog }), 'Wait for the form');
}

/** Everything the dashboard shows for the period on screen, once the cards have drawn. */
async function dashboardNow(ctx: VerbContext, label: string, ready: string): Promise<Shown> {
  const seen = await until<Shown>(ctx, `(ha) => { ${READ} return { done: !!period && (${ready}), period, nodes, devices, rows }; }`, label, 20_000);
  if (!seen.data) throw new Error(`${label}: the Energy dashboard drew nothing`);
  return seen.data;
}

/** Page-side text of the open dialog, through shadow roots. */
const DIALOG_TEXT = (dialog: string) => `(ha) => {
  const deepText = (node) => [...(node.shadowRoot ? node.shadowRoot.childNodes : []), ...node.childNodes].map((c) => (c.nodeType === 3 ? c.textContent : c.nodeType === 1 && c.tagName !== 'STYLE' ? deepText(c) : '')).join(' ');
  const host = ha.deepAll('${dialog}').find((d) => ha.deepAll('ha-button', d).some(ha.visible));
  return host ? deepText(host).replace(/\\s+/g, ' ').trim() : '';
}`;

export const verbs = {
  // --- Settings: individual devices ------------------------------------------

  // Add device > the meter by its name, optionally the upstream device, Save.
  async addDeviceNamed(ctx: VerbContext, body?: { device?: string; upstream?: string }): Promise<{ saved: boolean }> {
    if (!body?.device) throw new Error('addDeviceNamed needs the device');
    await pressAdd(ctx, 'Add device', DEVICE_DIALOG);
    await pickMeter(ctx, DEVICE_DIALOG, 'Device energy consumption', body.device);
    if (body.upstream) {
      const field = await markOne(
        ctx,
        `(ha) => { const host = ha.deepAll('${DEVICE_DIALOG}')[0]; const picker = host ? ha.deepAll('ha-energy-upstream-device-picker', host)[0] : null; return picker ? ha.deepAll('ha-picker-field, ha-generic-picker', picker).filter(ha.visible).slice(0, 1) : []; }`,
        'Find the upstream device field',
      );
      await press(ctx, target(field), 'Open the upstream device list');
      await press(ctx, target('ha-combo-box-item', { text: body.upstream }), `Choose ${body.upstream} as the upstream device`);
    }
    await capture(ctx, 'The device before saving');
    return { saved: await saveDialog(ctx, DEVICE_DIALOG) };
  },

  // Open Add device, pick a meter, open the upstream list and read what it
  // offers; then close it all again.
  async upstreamChoices(ctx: VerbContext, body?: { device?: string; upstream?: string; offered?: boolean }): Promise<{ choices: string[]; matches: boolean }> {
    if (!body?.device) throw new Error('upstreamChoices needs the device');
    await pressAdd(ctx, 'Add device', DEVICE_DIALOG);
    await pickMeter(ctx, DEVICE_DIALOG, 'Device energy consumption', body.device);
    const field = await markOne(
      ctx,
      `(ha) => { const host = ha.deepAll('${DEVICE_DIALOG}')[0]; const picker = host ? ha.deepAll('ha-energy-upstream-device-picker', host)[0] : null; return picker ? ha.deepAll('ha-picker-field, ha-generic-picker', picker).filter(ha.visible).slice(0, 1) : []; }`,
      'Find the upstream device field',
    );
    await press(ctx, target(field), 'Open the upstream device list');
    // The list draws as the picker opens; an empty one draws nothing, so give
    // it a moment either way and read what is there.
    const seen = await until<{ choices: string[]; text: string }>(
      ctx,
      `(ha) => { const choices = ha.deepAll('ha-combo-box-item').filter((i) => ha.visible(i)).map((i) => (i.innerText || '').replace(/\\s+/g, ' ').trim()).filter(Boolean); return { done: choices.some((c) => /No eligible upstream devices|Workshop|Table saw/.test(c)) && choices.length > 1, choices, text: (${DIALOG_TEXT(DEVICE_DIALOG)})(ha) }; }`,
      'Read the upstream choices',
      4_000,
    );
    await capture(ctx, 'The upstream device choices');
    const choices = seen.data?.choices ?? [];
    await key(ctx, 'Escape', 'Close the list');
    await cancelDialog(ctx, DEVICE_DIALOG);
    // an empty list draws its own "No eligible upstream devices" row
    const offeredUpstream = body.upstream ? choices.some((c) => c.includes(body.upstream!)) : !choices.some((c) => c.includes('No eligible upstream devices'));
    return { choices: choices.slice(0, 10), matches: offeredUpstream === (body.offered === true) };
  },

  // Edit the device's row and read its upstream device; then cancel.
  async upstreamOf(ctx: VerbContext, body?: { device?: string; upstream?: string; shows?: boolean }): Promise<{ text: string; matches: boolean }> {
    if (!body?.device || !body.upstream) throw new Error('upstreamOf needs the device and its upstream');
    await openSettings(ctx);
    const edit = await markOne(
      ctx,
      `(ha, hostOf) => ha.deepAll('ha-energy-device-settings .row, .row', ha.deepAll('ha-energy-device-settings')[0] || document).filter((r) => ha.visible(r) && r.device && (r.innerText || '').split('\\n').map((s) => s.trim()).includes(${JSON.stringify(body.device)})).flatMap((r) => ha.deepAll('button[aria-label="Edit"]', r).map((b) => hostOf(b, 'HA-ICON-BUTTON') || b)).slice(0, 1)`,
      `Find the edit button of ${body.device}`,
    );
    await press(ctx, target(edit), `Edit ${body.device}`);
    await waitFor(ctx, target('ha-energy-upstream-device-picker', { within: DEVICE_DIALOG }), 'Wait for the device form');
    const shows = body.shows !== false;
    const seen = await until<{ text: string }>(ctx, `(ha) => { const text = (${DIALOG_TEXT(DEVICE_DIALOG)})(ha); return { done: /Upstream device/.test(text) && text.includes(${JSON.stringify(body.upstream)}) === ${shows}, text }; }`, 'Read the upstream device', 5_000);
    await capture(ctx, 'The upstream device of the saved device');
    await cancelDialog(ctx, DEVICE_DIALOG);
    return { text: (seen.data?.text ?? '').slice(0, 400), matches: seen.satisfied };
  },

  // Delete the device's row (confirmed).
  async removeDeviceRow(ctx: VerbContext, body?: { device?: string }): Promise<{ removed: boolean }> {
    if (!body?.device) throw new Error('removeDeviceRow needs the device');
    await openSettings(ctx);
    const bin = await markOne(
      ctx,
      `(ha, hostOf) => ha.deepAll('.row', ha.deepAll('ha-energy-device-settings')[0] || document).filter((r) => ha.visible(r) && r.device && (r.innerText || '').split('\\n').map((s) => s.trim()).includes(${JSON.stringify(body.device)})).flatMap((r) => ha.deepAll('button[aria-label="Delete"]', r).map((b) => hostOf(b, 'HA-ICON-BUTTON') || b)).slice(0, 1)`,
      `Find the delete button of ${body.device}`,
    );
    await press(ctx, target(bin), `Delete ${body.device}`);
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Confirm');
    const gone = await until(ctx, `(ha) => ({ done: !ha.deepAll('dialog-box').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for it to go', 10_000);
    return { removed: gone.satisfied };
  },

  // The device usage chart's legend for the period on screen: each device
  // with the kWh it is credited ("Workshop breaker (untracked) 7.2 kWh" is the
  // breaker's own use after its child's).
  async deviceBars(ctx: VerbContext, body?: { first?: string; firstKwh?: string; second?: string; secondKwh?: string; total?: string }): Promise<{ bars: Record<string, number>; total: number; legend: string; matches: boolean }> {
    const names = [body?.first, body?.second].filter((n): n is string => !!n);
    const wanted: Record<string, number> = {};
    if (body?.first) wanted[body.first] = Number(body.firstKwh);
    if (body?.second) wanted[body.second] = Number(body.secondKwh);
    // Page-side: the legend text of the card, parsed into name -> kWh.
    const legend = `(ha) => {
      const deepText = (n) => [...(n.shadowRoot ? n.shadowRoot.childNodes : []), ...n.childNodes].map((c) => (c.nodeType === 3 ? c.textContent : c.nodeType === 1 && c.tagName !== 'STYLE' ? deepText(c) : '')).join(' ');
      const card = ha.deepAll('hui-energy-devices-detail-graph-card').find(ha.visible);
      const text = card ? deepText(card).replace(/\\s+/g, ' ').trim() : '';
      const bars = {};
      for (const name of ${JSON.stringify(names)}) {
        const at = text.indexOf(name);
        const match = at < 0 ? null : /([\\d,.]+) kWh/.exec(text.slice(at + name.length));
        if (match) bars[name] = Number(match[1].replace(/,/g, ''));
      }
      const wanted = ${JSON.stringify(wanted)};
      const done = Object.keys(wanted).every((n) => bars[n] !== undefined && Math.abs(bars[n] - wanted[n]) <= ${ROUNDING});
      return { done, bars, text: text.slice(0, 300) };
    }`;
    const seen = await until<{ bars: Record<string, number>; text: string }>(ctx, legend, 'Read the devices legend', 60_000);
    await read(ctx, `(ha) => { const card = ha.deepAll('hui-energy-devices-detail-graph-card').find(ha.visible); if (card) card.scrollIntoView({ block: 'center' }); return { ok: !!card }; }`, 'Scroll to the devices chart');
    await capture(ctx, 'Individual devices');
    const bars = seen.data?.bars ?? {};
    const total = Math.round(Object.values(bars).reduce((a, b) => a + b, 0) * 100) / 100;
    const matches = seen.satisfied && (body?.total === undefined || close(total, Number(body.total)));
    return { bars, total, legend: seen.data?.text ?? '', matches };
  },

  // --- Settings: grid, solar, home meter -------------------------------------

  async addGridNamed(ctx: VerbContext, body?: { meter?: string; name?: string }): Promise<{ saved: boolean }> {
    return energyVerbs.addGrid(ctx, { meter: body?.meter, name: body?.name });
  },

  async addSolarNamed(ctx: VerbContext, body?: { meter?: string; name?: string }): Promise<{ saved: boolean }> {
    return energyVerbs.addSource(ctx, { kind: 'solar', meter: body?.meter, name: body?.name });
  },

  // Home consumption > Add home meter: the sensor, an optional display name.
  async addHomeMeter(ctx: VerbContext, body?: { meter?: string; name?: string }): Promise<{ saved: boolean }> {
    if (!body?.meter) throw new Error('addHomeMeter needs the meter');
    await pressAdd(ctx, 'Add home meter', HOME_DIALOG);
    await pickMeter(ctx, HOME_DIALOG, 'Home energy', body.meter);
    if (body.name) await type(ctx, target(await dialogField(ctx, HOME_DIALOG, 'Display name')), body.name, 'Name the home meter');
    await capture(ctx, 'The home meter before saving');
    return { saved: await saveDialog(ctx, HOME_DIALOG) };
  },

  // Edit home meter: choose another sensor.
  async changeHomeMeter(ctx: VerbContext, body?: { meter?: string }): Promise<{ saved: boolean }> {
    if (!body?.meter) throw new Error('changeHomeMeter needs the meter');
    await openSettings(ctx);
    await press(ctx, target('button[aria-label="Edit home meter"]'), 'Edit the home meter');
    await waitFor(ctx, target('ha-statistic-picker', { within: HOME_DIALOG }), 'Wait for the form');
    await pickMeter(ctx, HOME_DIALOG, 'Home energy', body.meter);
    return { saved: await saveDialog(ctx, HOME_DIALOG) };
  },

  // The settings offer no second home meter once there is one.
  async homeMeterOffered(ctx: VerbContext, body?: { offered?: boolean }): Promise<{ offered: boolean; listed: boolean; matches: boolean }> {
    await openSettings(ctx);
    const seen = await read<{ offered: boolean; listed: boolean }>(
      ctx,
      `(ha) => { const card = ha.deepAll('ha-energy-home-settings').find(ha.visible); return { offered: !!card && ha.deepAll('ha-button', card).some((b) => ha.visible(b) && /Add home meter/.test(b.innerText || '')), listed: !!card && ha.deepAll('button[aria-label="Edit home meter"]', card).length === 1 }; }`,
      'Read the home consumption card',
    );
    await capture(ctx, 'Home consumption');
    return { ...seen, matches: seen.offered === (body?.offered === true) };
  },

  // Yesterday on the dashboard: the distribution card's home, grid and solar,
  // and the device legend's untracked share. Each field asked for must match;
  // the verb waits for the cards to settle on them.
  async homeUse(ctx: VerbContext, body?: { home?: string; untracked?: string; grid?: string; solar?: string }): Promise<{ home: number | null; untracked: number | null; grid: number | null; solar: number | null; nodes: string[]; legend: string; matches: boolean }> {
    const want = (v?: string) => (v === undefined ? 'null' : String(Number(v)));
    const page = `(ha) => {
      ${READ}
      const deepText = (n) => [...(n.shadowRoot ? n.shadowRoot.childNodes : []), ...n.childNodes].map((c) => (c.nodeType === 3 ? c.textContent : c.nodeType === 1 && c.tagName !== 'STYLE' ? deepText(c) : '')).join(' ');
      const card = ha.deepAll('hui-energy-devices-detail-graph-card').find(ha.visible);
      const legend = card ? deepText(card).replace(/\\s+/g, ' ').trim() : '';
      const kwh = (text) => { const m = /(-?[\\d,]*\\.?\\d+) kWh/.exec(text || ''); return m ? Number(m[1].replace(/,/g, '')) : null; };
      const node = (kind) => kwh((nodes.find((n) => n.kind === kind) || {}).text);
      const at = legend.indexOf('Untracked consumption');
      const untracked = at < 0 ? 0 : kwh(legend.slice(at));
      const got = { home: node('home'), grid: node('grid'), solar: node('solar'), untracked };
      const wanted = { home: ${want(body?.home)}, grid: ${want(body?.grid)}, solar: ${want(body?.solar)}, untracked: ${want(body?.untracked)} };
      const done = !!period && Object.keys(wanted).every((k) => wanted[k] === null || (got[k] !== null && Math.abs(got[k] - wanted[k]) <= ${ROUNDING}));
      return { done, ...got, nodes: nodes.map((n) => n.kind + ': ' + n.text), legend: legend.slice(0, 300) };
    }`;
    const seen = await until<{ home: number | null; untracked: number | null; grid: number | null; solar: number | null; nodes: string[]; legend: string }>(ctx, page, 'Read the home use', 60_000);
    await capture(ctx, 'The home use');
    const d = seen.data ?? { home: null, untracked: null, grid: null, solar: null, nodes: [], legend: '' };
    return { ...d, matches: seen.satisfied };
  },

  // The home meter's row in the settings: named as asked, or by the home's own name.
  async homeMeterLabel(ctx: VerbContext, body?: { name?: string }): Promise<{ label: string; expected: string; matches: boolean }> {
    await openSettings(ctx);
    const seen = await read<{ label: string; expected: string }>(
      ctx,
      `() => { const hass = document.querySelector('home-assistant').hass; return { label: '', expected: ${JSON.stringify(body?.name ?? '')} || hass.config.location_name }; }`,
      'Read the home name',
    );
    const row = await until<{ label: string }>(ctx, `(ha) => { const card = ha.deepAll('ha-energy-home-settings').find(ha.visible); const row = card ? ha.deepAll('.row .content', card).filter(ha.visible)[0] : null; const label = row ? (row.innerText || '').trim() : ''; return { done: label === ${JSON.stringify(seen.expected)}, label }; }`, 'Read the home meter row', 10_000);
    await capture(ctx, 'The home meter row');
    return { label: row.data?.label ?? '', expected: seen.expected, matches: row.satisfied };
  },

  // --- Export-only grid connection ---------------------------------------------

  // A second grid connection: only the export meter, one inverted power sensor.
  async addExportOnlyGrid(ctx: VerbContext, body?: { meter?: string; power?: string }): Promise<{ saved: boolean }> {
    if (!body?.meter || !body.power) throw new Error('addExportOnlyGrid needs the export meter and the power sensor');
    await pressAdd(ctx, 'Add grid connection', GRID_DIALOG);
    await pickMeter(ctx, GRID_DIALOG, 'Energy exported to grid', body.meter);
    await press(ctx, target('ha-radio-option[value="inverted"]', { within: GRID_DIALOG }), 'Choose Inverted');
    await pickMeter(ctx, GRID_DIALOG, 'Power measurement', body.power);
    await capture(ctx, 'The export-only connection before saving');
    return { saved: await saveDialog(ctx, GRID_DIALOG) };
  },

  // The flow card and the sources table: what went to the grid, what came from it.
  async gridFlows(ctx: VerbContext, body?: { imported?: string; exported?: string; importName?: string; exportName?: string }): Promise<{ nodes: string[]; rows: string[]; text: string; matches: boolean }> {
    const page = `(ha) => {
      ${READ}
      const deepText = (n) => [...(n.shadowRoot ? n.shadowRoot.childNodes : []), ...n.childNodes].map((c) => (c.nodeType === 3 ? c.textContent : c.nodeType === 1 && c.tagName !== 'STYLE' ? deepText(c) : '')).join(' ');
      const cardText = (tag) => { const c = ha.deepAll(tag).find(ha.visible); return c ? deepText(c).replace(/\\s+/g, ' ').trim() : ''; };
      const distText = cardText('hui-energy-distribution-card');
      const gridNode = (nodes.find((n) => n.kind === 'grid') || {}).text || '';
      const amounts = [...distText.matchAll(/(-?[\\d,]*\\.?\\d+) kWh/g)].map((m) => Number(m[1].replace(/,/g, '')));
      const has = (v) => amounts.some((a) => Math.abs(a - v) <= ${ROUNDING});
      const rowKwh = (name) => { const row = rows.find((r) => r.name === name); const m = row ? /(-?[\\d,]*\\.?\\d+)/.exec(row.energy) : null; return m ? Number(m[1].replace(/,/g, '')) : null; };
      // an export-only connection reads negative in the table: it only gave back
      const importRow = rowKwh(${JSON.stringify(body?.importName)});
      const exportRow = rowKwh(${JSON.stringify(body?.exportName)});
      const rowsOk = importRow !== null && exportRow !== null && Math.abs(importRow - ${Number(body?.imported)}) <= ${ROUNDING} && Math.abs(exportRow + ${Number(body?.exported)}) <= ${ROUNDING};
      const done = !!period && rows.length > 0 && has(${Number(body?.imported)}) && has(${Number(body?.exported)}) && rowsOk;
      return { done, nodes: nodes.map((n) => n.kind + ': ' + n.text), rows: rows.map((r) => r.name + ' ' + r.energy), text: distText.slice(0, 300), gridNode };
    }`;
    const seen = await until<{ nodes: string[]; rows: string[]; text: string }>(ctx, page, 'Read the energy flows', 60_000);
    await capture(ctx, 'Where the energy flowed');
    const d = seen.data ?? { nodes: [], rows: [], text: '' };
    return { ...d, matches: seen.satisfied };
  },

  // --- One watt sensor, two sources ---------------------------------------------

  // Solar production measured by a power sensor only (the device's own watt
  // sensor, made earlier in the scenario). Whatever Home Assistant answers is
  // left on screen for the next step.
  async addSolarFromPower(ctx: VerbContext, body?: { device?: string }): Promise<{ saved: boolean }> {
    if (!body?.device) throw new Error('addSolarFromPower needs the device whose watt sensor it uses');
    await pressAdd(ctx, 'Add solar production', SOLAR_DIALOG);
    await pickMeter(ctx, SOLAR_DIALOG, 'Solar production power', remembered(ctx, `power:${body.device}`));
    await press(ctx, target('ha-button', { text: 'Save', within: SOLAR_DIALOG }), 'Press Save');
    return { saved: true };
  },

  // The question Home Assistant asks: use the sensor that already exists
  // instead of creating a second one from the same watts.
  async reuseOffered(ctx: VerbContext, body?: { sensor?: string }): Promise<{ text: string; matches: boolean }> {
    const sensor = String(body?.sensor);
    const seen = await until<{ text: string }>(
      ctx,
      `(ha) => { const box = ha.deepAll('dialog-box').find((d) => ha.deepAll('ha-button', d).some(ha.visible)); const text = box ? ((box.shadowRoot ? box.shadowRoot.textContent : '') || box.textContent || '').replace(/\\s+/g, ' ').trim() : ''; return { done: /Use existing energy sensor/.test(text) && text.includes(${JSON.stringify(sensor)} + ' already calculates the energy from') && /Use sensor/.test(text) && !/Create energy sensor/.test(text), text }; }`,
      'Wait for Home Assistant to offer the existing sensor',
      15_000,
    );
    await capture(ctx, 'The offer to reuse the sensor');
    return { text: (seen.data?.text ?? '').slice(0, 300), matches: seen.satisfied };
  },

  async acceptReuse(ctx: VerbContext): Promise<{ accepted: boolean }> {
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Press Use sensor');
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('dialog-box, ${SOLAR_DIALOG}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for Home Assistant to save the solar panels', 20_000);
    return { accepted: closed.satisfied };
  },

  // However many sensors Home Assistant now has that calculate "<device> energy".
  async oneEnergySensor(ctx: VerbContext, body?: { device?: string }): Promise<{ names: string[]; matches: boolean }> {
    const prefix = `${body?.device} energy`;
    const seen = await read<{ names: string[] }>(ctx, `() => ({ names: Object.values(document.querySelector('home-assistant').hass.states).map((s) => s.attributes.friendly_name || '').filter((n) => n.startsWith(${JSON.stringify(prefix)})) })`, 'Count the energy sensors');
    return { names: seen.names, matches: seen.names.length === 1 && seen.names[0] === prefix };
  },

  // Yesterday, before the sensor existed: the devices legend lists the device
  // with no kWh, so the whole of the home's use is untracked.
  async nothingBeforeCreation(ctx: VerbContext, body?: { device?: string }): Promise<{ legend: string; credited: number; untracked: number | null; home: number | null; matches: boolean }> {
    const name = String(body?.device);
    const page = `(ha) => {
      ${READ}
      const deepText = (n) => [...(n.shadowRoot ? n.shadowRoot.childNodes : []), ...n.childNodes].map((c) => (c.nodeType === 3 ? c.textContent : c.nodeType === 1 && c.tagName !== 'STYLE' ? deepText(c) : '')).join(' ');
      const card = ha.deepAll('hui-energy-devices-detail-graph-card').find(ha.visible);
      const legend = card ? deepText(card).replace(/\\s+/g, ' ').trim() : '';
      const kwh = (text) => { const m = /(-?[\\d,]*\\.?\\d+) kWh/.exec(text || ''); return m ? Number(m[1].replace(/,/g, '')) : null; };
      const at = legend.indexOf(${JSON.stringify(name)});
      const un = legend.indexOf('Untracked consumption');
      const between = at >= 0 && un > at ? legend.slice(at + ${JSON.stringify(name)}.length, un) : null;
      const credited = between === null ? null : (kwh(between) ?? 0);
      const untracked = un < 0 ? null : kwh(legend.slice(un));
      const home = kwh((nodes.find((n) => n.kind === 'home') || {}).text);
      return { done: !!period && credited !== null && untracked !== null && home !== null, credited, untracked, home, legend: legend.slice(0, 300) };
    }`;
    const seen = await until<{ credited: number; untracked: number | null; home: number | null; legend: string }>(ctx, page, 'Read what the device is credited', 60_000);
    await capture(ctx, 'The device before its sensor existed');
    const d = seen.data ?? { credited: -1, untracked: null, home: null, legend: '' };
    return { ...d, matches: seen.satisfied && d.credited === 0 && close(d.untracked, d.home ?? Number.NaN) };
  },

  // --- Customize cards ------------------------------------------------------------

  // Settings > Energy > the toolbar's Customize cards.
  async openCustomize(ctx: VerbContext): Promise<{ opened: boolean }> {
    await openSettings(ctx);
    await press(ctx, target('button[aria-label="Customize cards"]'), 'Press Customize cards');
    await waitFor(ctx, target('ha-switch', { within: CUSTOMIZE_DIALOG }), 'Wait for the card list', 15_000);
    await until(ctx, `(ha) => ({ done: ha.deepAll('ha-switch', ha.deepAll('${CUSTOMIZE_DIALOG}')[0] || document).filter(ha.visible).length > 0 })`, 'Wait for the cards to load', 10_000);
    await capture(ctx, 'Customize cards');
    return { opened: true };
  },

  // The sections the dialog lists, and the switch of one card in one of them.
  async customizeShows(ctx: VerbContext, body?: { section?: string; listed?: boolean; card?: string; unavailable?: boolean }): Promise<{ sections: string[]; matches: boolean }> {
    const page = `(ha) => {
      const dialog = ha.deepAll('${CUSTOMIZE_DIALOG}')[0];
      const panels = dialog ? ha.deepAll('ha-expansion-panel', dialog).filter(ha.visible) : [];
      return { done: panels.length > 0, sections: panels.map((p) => String(p.header || '').trim()) };
    }`;
    const seen = await until<{ sections: string[] }>(ctx, page, 'Read the sections', 10_000);
    const sections = seen.data?.sections ?? [];
    let matches = true;
    if (body?.section !== undefined) matches = sections.includes(body.section) === (body.listed !== false);
    if (body?.card) {
      const key = CARD_KEYS[body.card];
      if (!key) throw new Error(`No card "${body.card}" is known; known: ${Object.keys(CARD_KEYS).join(', ')}`);
      const sw = await read<{ found: boolean; checked: boolean; disabled: boolean }>(
        ctx,
        `(ha) => { const el = ha.deepAll('ha-switch[data-card-key="${key}"]', ha.deepAll('${CUSTOMIZE_DIALOG}')[0] || document)[0]; return { found: !!el, checked: !!(el && el.checked), disabled: !!(el && el.disabled) }; }`,
        `Read the switch of ${body.card}`,
      );
      matches = matches && sw.found && sw.disabled === (body.unavailable === true) && (body.unavailable !== true || !sw.checked);
    }
    await capture(ctx, 'Customize cards');
    return { sections, matches };
  },

  // Every switch of the section that can be switched: all off, or all on. Then Save.
  async customizeSection(ctx: VerbContext, body?: { section?: string; visible?: boolean }): Promise<{ changed: number; saved: boolean }> {
    const view = SECTION_VIEWS[String(body?.section)];
    if (!view) throw new Error(`No section "${String(body?.section)}" is known; known: ${Object.keys(SECTION_VIEWS).join(', ')}`);
    const wanted = body?.visible === true;
    let changed = 0;
    for (let round = 0; round < 12; round += 1) {
      const next = await markOne(
        ctx,
        `(ha) => ha.deepAll('ha-switch[data-card-key^="${view}."]', ha.deepAll('${CUSTOMIZE_DIALOG}')[0] || document).filter((el) => ha.visible(el) && !el.disabled && !!el.checked !== ${wanted}).slice(0, 1)`,
        'Find the next card to switch',
      ).catch(() => null);
      if (!next) break;
      await press(ctx, target(next), `Switch a card ${wanted ? 'on' : 'off'}`);
      changed += 1;
    }
    await capture(ctx, 'Customize cards before saving');
    await press(ctx, target('ha-button', { text: 'Save', within: CUSTOMIZE_DIALOG }), 'Press Save');
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${CUSTOMIZE_DIALOG}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for Home Assistant to save', 15_000);
    return { changed, saved: closed.satisfied };
  },

  // The tabs the Energy dashboard shows this person.
  async energyTabs(ctx: VerbContext, body?: { present?: string; second?: string; absent?: string }): Promise<{ tabs: string[]; matches: boolean }> {
    await goto(ctx, '/energy', 'Open the Energy dashboard');
    const wantPresent = [body?.present, body?.second].filter((t): t is string => !!t);
    const absent = body?.absent;
    const page = `(ha) => {
      const tabs = ha.deepAll('ha-tab-group-tab, ha-tab, [role="tab"], sl-tab, paper-tab').filter(ha.visible).map((t) => (t.innerText || t.textContent || '').trim().split('\\n')[0]).filter(Boolean);
      // with a single view Home Assistant draws no tab bar, only the view's title
      const title = ha.deepAll('.main-title').filter(ha.visible).map((t) => (t.innerText || '').trim()).filter(Boolean);
      const unique = [...new Set(tabs.length > 0 ? tabs : title.slice(0, 1))];
      const ok = ${JSON.stringify(wantPresent)}.every((t) => unique.includes(t)) && ${JSON.stringify(absent ?? null)} === null || !unique.includes(${JSON.stringify(absent ?? '')});
      return { done: unique.length > 0 && ${JSON.stringify(wantPresent)}.every((t) => unique.includes(t)) && (${JSON.stringify(absent ?? null)} === null || !unique.includes(${JSON.stringify(absent ?? '')})), tabs: unique, ok };
    }`;
    const seen = await until<{ tabs: string[] }>(ctx, page, 'Read the Energy tabs', 20_000);
    await capture(ctx, 'The Energy tabs');
    return { tabs: seen.data?.tabs ?? [], matches: seen.satisfied };
  },

  // Housekeeping, not behavior under test: the derived power sensor the
  // Inverted option registers has no config entry, so Settings offers no way
  // to delete it; the entity registry's own remove command does.
  async forgetInvertedSensor(ctx: VerbContext, body?: { sensor?: string }): Promise<{ gone: boolean }> {
    const id = String(body?.sensor);
    await read(ctx, `() => { const hass = document.querySelector('home-assistant').hass; hass.callWS({ type: 'config/entity_registry/remove', entity_id: ${JSON.stringify(id)} }).catch(() => undefined); return { requested: true }; }`, 'Remove the derived sensor');
    const gone = await until(ctx, `() => ({ done: !(${JSON.stringify(id)} in document.querySelector('home-assistant').hass.entities) && !(${JSON.stringify(id)} in document.querySelector('home-assistant').hass.states) })`, 'Wait for the derived sensor to go', 15_000);
    return { gone: gone.satisfied };
  },

  async devicesAsPieChart(ctx: VerbContext): Promise<{ pie: boolean }> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { type } = await read<{ type: string }>(ctx, `(ha) => { ${READ} return { type: devices.length ? devices[0].type : '' }; }`, 'Which chart is it?');
      if (type === 'pie') break;
      const toggle = await markOne(ctx, `(ha, hostOf) => ha.deepAll('button[aria-label="Change chart type"]', ha.deepAll('hui-energy-devices-graph-card').find(ha.visible) || document).filter(ha.visible).map((b) => hostOf(b, 'HA-ICON-BUTTON') || b).slice(0, 1)`, 'Find Change chart type');
      await press(ctx, target(toggle), 'Change the chart type');
    }
    const pie = await until(ctx, `(ha) => { ${READ} return { done: devices.some((d) => d.type === 'pie') }; }`, 'Wait for the pie', 10_000);
    return { pie: pie.satisfied };
  },
};

export const verbsMeta = {
  addDeviceNamed: { title: 'Add an individual device by its name' },
  upstreamChoices: { title: 'Read the upstream device choices' },
  upstreamOf: { title: "Read a device's upstream device" },
  removeDeviceRow: { title: 'Delete a device from the energy settings' },
  deviceBars: { title: 'Read the individual devices chart' },
  addGridNamed: { title: 'Add a grid connection' },
  addSolarNamed: { title: 'Add solar production' },
  addHomeMeter: { title: 'Add a home meter' },
  changeHomeMeter: { title: 'Change the home meter' },
  homeMeterOffered: { title: 'Read the home consumption card' },
  homeUse: { title: "Read the home's use" },
  homeMeterLabel: { title: 'Read the home meter row' },
  addExportOnlyGrid: { title: 'Add an export-only grid connection' },
  gridFlows: { title: 'Read the grid flows' },
  forgetInvertedSensor: { title: 'Forget the derived power sensor' },
  openCustomize: { title: 'Open Customize cards' },
  customizeShows: { title: 'Read Customize cards' },
  customizeSection: { title: 'Switch the cards of a section' },
  energyTabs: { title: 'Read the Energy tabs' },
  addSolarFromPower: { title: 'Add solar production from a power sensor' },
  reuseOffered: { title: 'Read the offer to reuse a sensor' },
  acceptReuse: { title: 'Use the existing sensor' },
  oneEnergySensor: { title: 'Count the energy sensors' },
  nothingBeforeCreation: { title: 'Read what the device is credited' },
  devicesAsPieChart: { title: 'Show the devices as a pie' },
};
