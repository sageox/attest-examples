import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, drag, goto, press, read, target, type, until, waitFor, wheel } from './home.js';
import { downloadStarted, watchDownloads } from './logs.js';
import { deleteEntity, makeTemplate, putInRoom } from './maintenance.js';
import { entityIdOf, markOne, pickerReady, pickOption, remembered, shownName, tag } from './more-info.js';

// History (/history, src/panels/history in home-assistant/frontend): a
// sources pane to pick what to look at, a date range, and one chart per kind
// of data (one per unit for sensors). On/off devices are drawn as a timeline
// row each; the chart's own data (historyData) holds exactly the rows it
// draws. The charts are synced (sync-charts): zooming one zooms all, and the
// zoom bar under them (ha-chart-zoom-slider) shows and moves the window.

// Page-side source: the visible window of every history chart, as the chart
// itself holds it (ECharts dataZoom, in percent of the date range).
const WINDOWS = `
  const panel = ha.deepAll('ha-panel-history').find(ha.visible);
  const bases = panel ? ha.deepAll('ha-chart-base', panel).filter(ha.visible) : [];
  const windows = bases.map((base) => {
    const zoom = base.chart && base.chart.getOption ? (base.chart.getOption().dataZoom || [])[0] : null;
    return zoom ? { start: Math.round(zoom.start * 10) / 10, end: Math.round(zoom.end * 10) / 10 } : null;
  }).filter(Boolean);
  const bar = panel ? ha.deepAll('div.range[role="slider"]', panel).find(ha.visible) : null;
  const barShows = bar ? bar.getAttribute('aria-valuetext') || '' : '';
`;

interface Window extends JsonObject {
  start: number;
  end: number;
}

async function windows(ctx: VerbContext, label: string): Promise<{ windows: Window[]; barShows: string }> {
  return read<{ windows: Window[]; barShows: string }>(ctx, `(ha) => { ${WINDOWS} return { windows, barShows }; }`, label);
}

// History and Activity build their CSV in the page and download it from a
// blob: URL they revoke right after the click (src/util/file_download.ts).
// The session browser holds a plain-HTTP download for an "insecure download"
// answer it never gets (see logs.ts), and by then the blob is gone, so these
// files never reach its download folder. What the page hands the download
// is recorded instead: a pass-through wrapper on URL.createObjectURL keeps
// the text of each blob it is given. It changes nothing the page does.

/** Start recording blobs the page turns into download links; returns how many it had made before. */
export async function watchBlobs(ctx: VerbContext): Promise<number> {
  const { count } = await read<{ count: number }>(
    ctx,
    `() => {
      if (!window.__bddBlobs) {
        window.__bddBlobs = [];
        const make = URL.createObjectURL.bind(URL);
        URL.createObjectURL = (blob) => {
          const entry = { type: blob && blob.type ? String(blob.type) : '', text: null };
          window.__bddBlobs.push(entry);
          if (blob && typeof blob.text === 'function') blob.text().then((t) => { entry.text = t; });
          return make(blob);
        };
      }
      return { count: window.__bddBlobs.length };
    }`,
    'Watch what the page hands its downloads',
  );
  return count;
}

/** The text of the first blob made after `before` (once read), split into CSV rows. */
export async function blobCsv(ctx: VerbContext, before: number, label: string): Promise<{ found: boolean; header: string; rows: string[][] }> {
  const settled = await until<{ text: string | null }>(
    ctx,
    `() => { const b = (window.__bddBlobs || [])[${before}]; return { done: !!b && typeof b.text === 'string', text: b ? b.text : null }; }`,
    label,
    10_000,
  );
  const lines = (settled.data?.text ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return { found: settled.satisfied, header: lines[0] ?? '', rows: lines.slice(1).map((l) => l.split(',')) };
}


// --- Sources: a room, narrowed to a type (2026.9) ---------------------------
//
// The sources pane picks targets (Add target > a room) and narrows them by
// Type (a domain, or one device class of it). History remembers both in the
// browser for the next visit without a link (historyPickedValue,
// historySourceFilters).

const PANEL = 'ha-panel-history';
const TYPES = 'ha-filter-entity-types';

// Page-side source: the rows the History charts draw (by name) and what the
// panel is narrowed to.
const SHOWN = `
  const panel = ha.deepAll('${PANEL}').find(ha.visible);
  const charts = panel ? ha.deepAll('state-history-charts', panel).find(ha.visible) : null;
  const data = charts && charts.historyData ? charts.historyData : { line: [], timeline: [] };
  const rows = [
    ...(data.timeline || []).map((t) => t.name),
    ...(data.line || []).flatMap((l) => (l.data || []).map((d) => d.name)),
  ];
  const picked = panel ? panel._targetPickerValue || {} : {};
  const areas = [].concat(picked.area_id || []);
  const types = panel && panel._filters ? panel._filters.types || [] : [];
`;

/** The id Home Assistant gives the room with this name. */
async function areaIdOf(ctx: VerbContext, room: string): Promise<string> {
  const { id } = await read<{ id: string | null }>(
    ctx,
    `() => { const areas = Object.values(document.querySelector('home-assistant').hass.areas); const found = areas.filter((a) => a.name === ${JSON.stringify(room)}); return { id: found.length === 1 ? found[0].area_id : null }; }`,
    `Find the room ${room}`,
  );
  if (!id) throw new Error(`Expected one room named "${room}"`);
  return id;
}

export const verbs = {
  // History is on screen and draws a row for the device, with at least one
  // stretch of state in it.
  async showsDevice(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; onHistory: boolean; rows: string[]; drawn: boolean }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('showsDevice needs the device');
    const settled = await until<{ onHistory: boolean; rows: string[]; drawn: boolean }>(
      ctx,
      `(ha) => {
        const panel = ha.deepAll('ha-panel-history').find(ha.visible);
        const charts = panel ? ha.deepAll('state-history-charts', panel).find(ha.visible) : null;
        const data = charts && charts.historyData ? charts.historyData : { line: [], timeline: [] };
        const timeline = (data.timeline || []).map((t) => ({ name: t.name, points: (t.data || []).length }));
        const lines = (data.line || []).flatMap((l) => (l.data || []).map((d) => ({ name: d.name, points: (d.states || []).length })));
        const all = [...timeline, ...lines];
        const row = all.find((r) => r.name === ${JSON.stringify(device)});
        const chartShown = !!charts && ha.deepAll('state-history-chart-timeline, state-history-chart-line', charts).some(ha.visible);
        return { done: !!row && row.points > 0 && chartShown, onHistory: location.pathname === '/history' && !!panel, rows: all.map((r) => r.name), drawn: !!row && row.points > 0 && chartShown };
      }`,
      `Wait for History to draw ${device}`,
      20_000,
    );
    await capture(ctx, `History of ${device}`);
    return { device, onHistory: settled.data?.onHistory ?? false, rows: settled.data?.rows ?? [], drawn: settled.satisfied };
  },

  // The history of two sensors over the past day, opened from a link to it
  // (a bookmark, or a link someone shared): /history?entity_id=…&start_date=…
  async openTwo(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ charts: number; drawn: boolean }> {
    if (!body?.first || !body.second) throw new Error('openTwo needs two sensors');
    await goto(ctx, '/history', 'Open History');
    const ids = [await entityIdOf(ctx, body.first), await entityIdOf(ctx, body.second)];
    const { start } = await read<{ start: string }>(ctx, '() => ({ start: new Date(Date.now() - 24 * 3600 * 1000).toISOString() })', 'Work out a day ago');
    await goto(ctx, `/history?entity_id=${ids.join(',')}&start_date=${encodeURIComponent(start)}`, `Open the past day of ${body.first} and ${body.second}`);
    const drawn = await until<{ charts: number }>(
      ctx,
      `(ha) => { ${WINDOWS} return { done: windows.length >= 2, charts: windows.length }; }`,
      'Wait for both charts',
      20_000,
    );
    await waitFor(ctx, target('ha-chart-zoom-slider'), 'Wait for the zoom bar', 10_000);
    return { charts: drawn.data?.charts ?? 0, drawn: drawn.satisfied };
  },

  // One sensor's past day, opened from a link to it, as openTwo does.
  async openOne(ctx: VerbContext, body?: { sensor?: string }): Promise<{ drawn: boolean }> {
    if (!body?.sensor) throw new Error('openOne needs the sensor');
    await goto(ctx, '/history', 'Open History');
    const id = await entityIdOf(ctx, body.sensor);
    const { start } = await read<{ start: string }>(ctx, '() => ({ start: new Date(Date.now() - 24 * 3600 * 1000).toISOString() })', 'Work out a day ago');
    ctx.state.set('historyFrom', start);
    await goto(ctx, `/history?entity_id=${id}&start_date=${encodeURIComponent(start)}`, `Open the past day of ${body.sensor}`);
    const drawn = await until(ctx, `(ha) => { ${WINDOWS} return { done: windows.length >= 1 }; }`, 'Wait for the chart', 20_000);
    return { drawn: drawn.satisfied };
  },

  // The page's menu > Download data: History hands the browser history.csv.
  async download(ctx: VerbContext): Promise<{ started: boolean; name: string | null }> {
    const before = await watchDownloads(ctx);
    ctx.state.set('blobsBefore', String(await watchBlobs(ctx)));
    const menu = await markOne(ctx, `(ha) => ha.deepAll('ha-dropdown[slot="actionItems"] ha-icon-button[slot="trigger"], ha-icon-button[slot="trigger"]', ha.deepAll('ha-panel-history')[0] || document).filter(ha.visible).slice(0, 1)`, 'Find the History menu');
    await press(ctx, target(menu), 'Open the History menu');
    await press(ctx, target('ha-dropdown-item[value="download"]', { within: 'ha-panel-history' }), 'Choose Download data');
    const name = await downloadStarted(ctx, before, 'Wait for the download to start');
    return { started: name !== null, name };
  },

  // The file History handed the download holds the sensor's states over the
  // period: History's own columns, every row about this sensor, none older
  // than the period.
  async downloadedHistory(ctx: VerbContext, body?: { sensor?: string }): Promise<{ found: boolean; header: string; rows: number; onlyThisSensor: boolean; inPeriod: boolean }> {
    if (!body?.sensor) throw new Error('downloadedHistory needs the sensor');
    const id = await entityIdOf(ctx, body.sensor);
    const from = Date.parse(String(ctx.state.get('historyFrom') ?? ''));
    const { found, header, rows } = await blobCsv(ctx, Number(ctx.state.get('blobsBefore') ?? 0), 'Read the file History downloaded');
    await capture(ctx, 'History after the download');
    const times = rows.map((r) => Date.parse(r[2] ?? ''));
    return {
      found: found && header === 'entity_id,state,last_changed',
      header,
      rows: rows.length,
      onlyThisSensor: rows.length > 0 && rows.every((r) => r[0] === id),
      // The first row may be the state the sensor already had when the period began.
      inPeriod: rows.length > 0 && times.every((t) => Number.isFinite(t)) && times.slice(1).every((t) => !Number.isFinite(from) || t >= from - 1000),
    };
  },

  // Control held, mouse wheel up over the first chart: HA's charts zoom only
  // with Control (or a pinch); a plain wheel scrolls the page.
  async zoomOneChart(ctx: VerbContext): Promise<{ zoomed: boolean }> {
    const chart = await markOne(ctx, `(ha) => ha.deepAll('ha-chart-base', ha.deepAll('ha-panel-history')[0] || document).filter(ha.visible).slice(0, 1)`, 'Find the first chart');
    await wheel(ctx, target(chart), { deltaY: -500, modifiers: ['Control'] }, 'Zoom in on the first chart (Control + wheel)');
    const zoomed = await until(ctx, `(ha) => { ${WINDOWS} return { done: windows.length > 0 && windows[0].end - windows[0].start < 100 }; }`, 'Wait for the chart to zoom', 10_000);
    return { zoomed: zoomed.satisfied };
  },

  // Every chart shows the same, narrower window, and the zoom bar says so.
  async zoomedTogether(ctx: VerbContext): Promise<{ windows: Window[]; barShows: string; zoomedIn: boolean; together: boolean }> {
    const settled = await until<{ windows: Window[]; barShows: string }>(
      ctx,
      `(ha) => {
        ${WINDOWS}
        const same = windows.length >= 2 && windows.every((w) => Math.abs(w.start - windows[0].start) < 0.5 && Math.abs(w.end - windows[0].end) < 0.5);
        return { done: same && windows[0].end - windows[0].start < 100, windows, barShows };
      }`,
      'Read the window of each chart',
      10_000,
    );
    await capture(ctx, 'Both charts zoomed');
    const shown = settled.data?.windows ?? [];
    return {
      windows: shown,
      barShows: settled.data?.barShows ?? '',
      zoomedIn: shown.length >= 2 && shown[0].end - shown[0].start < 100,
      together: settled.satisfied,
    };
  },

  // Drag the zoom bar's window to the left: the charts follow, keeping the
  // same width of time on screen.
  async slideWindow(ctx: VerbContext): Promise<{ before: Window | null; after: Window | null; slid: boolean; together: boolean }> {
    const before = (await windows(ctx, 'Read the window before sliding')).windows[0] ?? null;
    const pill = await markOne(ctx, `(ha) => ha.deepAll('div.range[role="slider"]', ha.deepAll('ha-panel-history')[0] || document).filter(ha.visible)`, 'Find the zoom window');
    await drag(ctx, target(pill), { dx: -120, dy: 0 }, 'Slide the zoom window back along the day');
    const settled = await until<{ windows: Window[] }>(
      ctx,
      `(ha) => {
        ${WINDOWS}
        const moved = !!${JSON.stringify(before)} && windows.length > 0 && windows[0].start < ${before ? before.start : 0} - 0.5;
        const same = windows.length >= 2 && windows.every((w) => Math.abs(w.start - windows[0].start) < 0.5 && Math.abs(w.end - windows[0].end) < 0.5);
        return { done: moved && same, windows };
      }`,
      'Wait for the charts to follow',
      10_000,
    );
    const after = settled.data?.windows?.[0] ?? null;
    const width = (w: Window | null) => (w ? w.end - w.start : -1);
    return {
      before,
      after,
      slid: !!before && !!after && after.start < before.start - 0.5 && Math.abs(width(after) - width(before)) < 1,
      together: settled.satisfied,
    };
  },

  // A motion sensor of this run's own in the room: a Template binary sensor
  // (motion, always detecting), tagged per run, put in the room from its
  // settings. Later steps find it by the step's name (more-info: shownName).
  async motionSensorInRoom(ctx: VerbContext, body?: { name?: string; room?: string }): Promise<{ name: string; created: boolean; inRoom: boolean }> {
    if (!body?.name || !body.room) throw new Error('motionSensorInRoom needs the name and the room');
    const made = await makeTemplate(ctx, { kind: 'Binary sensor', name: `${body.name} ${tag()}`, state: '{{ true }}', deviceClass: 'Motion' });
    ctx.state.set(`toggle:${body.name}`, made.name);
    const placed = await putInRoom(ctx, made.name, body.room);
    return { name: made.name, created: made.created, inRoom: placed.inRoom };
  },

  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    await goto(ctx, '/history', 'Open History');
    await waitFor(ctx, target('ha-target-picker', { within: PANEL }), 'Wait for History', 20_000);
    return { opened: true };
  },

  // Add target > Areas > the room; then Type > search the type > tick it.
  async pickRoomOfType(ctx: VerbContext, body?: { room?: string; type?: string }): Promise<{ room: string; type: string; picked: boolean }> {
    if (!body?.room || !body.type) throw new Error('pickRoomOfType needs the room and the type');
    const areaId = await areaIdOf(ctx, body.room);
    await press(ctx, target('ha-button', { text: 'Add target', within: 'ha-target-picker' }), 'Press Add target');
    await pickerReady(ctx);
    // Areas only: a media player is named "Living Room" too.
    await press(ctx, target('ha-filter-chip[aria-label="Filter: Areas"]', { within: 'ha-picker-combo-box' }), 'Show areas only');
    await pickOption(ctx, body.room);
    // A press right after the room picker closes may not register under load
    // (the panel stays shut); a person presses again.
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      await press(ctx, target('ha-expansion-panel', { within: TYPES }), attempt === 1 ? 'Open Type' : 'Open Type again');
      const open = await until(ctx, `(ha) => ({ done: ha.deepAll('ha-input-search', ha.deepAll('${TYPES}')[0] || document).some(ha.visible) })`, 'Wait for the types', 5_000);
      if (open.satisfied) break;
    }
    const field = await markOne(ctx, `(ha) => ha.deepAll('ha-input-search', ha.deepAll('${TYPES}')[0] || document).filter(ha.visible).map((h) => ha.deepAll('input', h)[0])`, 'Find the type search');
    // The search field shows what it searches for in lower case.
    await type(ctx, target(field), body.type.toLowerCase(), `Search the types for ${body.type}`);
    await press(ctx, target('ha-list-item-option', { text: body.type, within: TYPES }), `Tick ${body.type}`);
    const picked = await until(
      ctx,
      `(ha) => { ${SHOWN} return { done: areas.length === 1 && areas[0] === ${JSON.stringify(areaId)} && types.length === 1 }; }`,
      'Wait for History to narrow down',
      10_000,
    );
    await capture(ctx, `History: ${body.room}, ${body.type}`);
    return { room: body.room, type: body.type, picked: picked.satisfied };
  },

  // The date range's presets > Today.
  async pickToday(ctx: VerbContext): Promise<{ today: boolean }> {
    await press(ctx, target('ha-assist-chip', { within: 'ha-date-range-nav' }), 'Open the date range');
    await press(ctx, target('ha-list-item', { text: 'Today' }), 'Choose Today', 15_000);
    // A preset applies at once; the picker closes by itself or on Select.
    const { stillOpen } = await read<{ stillOpen: boolean }>(ctx, `(ha) => ({ stillOpen: ha.deepAll('ha-button').some((b) => ha.visible(b) && (b.innerText || '').trim() === 'Select') })`, 'Is the picker still open?');
    if (stillOpen) await press(ctx, target('ha-button', { text: 'Select' }), 'Press Select');
    const settled = await until(
      ctx,
      `(ha) => {
        const panel = ha.deepAll('${PANEL}').find(ha.visible);
        const start = panel ? new Date(panel._startDate) : null;
        const now = new Date();
        return { done: !!start && start.getFullYear() === now.getFullYear() && start.getMonth() === now.getMonth() && start.getDate() === now.getDate() && start.getHours() === 0 && start.getMinutes() === 0 };
      }`,
      'Wait for History to show today',
      10_000,
    );
    await capture(ctx, 'History for today');
    return { today: settled.satisfied };
  },

  // Both devices have a row drawn in History as it is narrowed now.
  async showsBoth(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ rows: string[]; both: boolean }> {
    if (!body?.first || !body.second) throw new Error('showsBoth needs two devices');
    const names = [shownName(ctx, body.first), shownName(ctx, body.second)];
    const settled = await until<{ rows: string[] }>(
      ctx,
      `(ha) => { ${SHOWN} return { done: ${JSON.stringify(names)}.every((n) => rows.includes(n)), rows }; }`,
      `Wait for ${names.join(' and ')} in History`,
      20_000,
    );
    await capture(ctx, 'What History draws');
    return { rows: settled.data?.rows ?? [], both: settled.satisfied };
  },

  // History draws rows, none of them the device's.
  async leavesOut(ctx: VerbContext, body?: { device?: string }): Promise<{ rows: string[]; left: boolean }> {
    if (!body?.device) throw new Error('leavesOut needs the device');
    const name = shownName(ctx, body.device);
    const settled = await until<{ rows: string[] }>(
      ctx,
      `(ha) => { ${SHOWN} return { done: rows.length > 0 && !rows.includes(${JSON.stringify(name)}), rows }; }`,
      `Check ${name} is left out of History`,
      10_000,
    );
    return { rows: settled.data?.rows ?? [], left: settled.satisfied };
  },

  // Somewhere else, then History again from the sidebar's address (no link).
  async leaveAndComeBack(ctx: VerbContext): Promise<{ back: boolean }> {
    await goto(ctx, '/home', 'Go to the Overview');
    await goto(ctx, '/history', 'Come back to History');
    await waitFor(ctx, target('ha-target-picker', { within: PANEL }), 'Wait for History', 20_000);
    return { back: true };
  },

  // History came back narrowed the same way: the room, the type, and what it
  // draws follow from them (the motion sensors, not the lamp).
  async stillNarrowed(ctx: VerbContext, body?: { room?: string; first?: string; second?: string; left?: string }): Promise<{ roomKept: boolean; typeKept: boolean; rows: string[]; rowsKept: boolean }> {
    if (!body?.room || !body.first || !body.second || !body.left) throw new Error('stillNarrowed needs the room, the two shown and the one left out');
    const areaId = await areaIdOf(ctx, body.room);
    const shown = [shownName(ctx, body.first), shownName(ctx, body.second)];
    const left = shownName(ctx, body.left);
    const settled = await until<{ areas: string[]; types: string[]; rows: string[] }>(
      ctx,
      `(ha) => {
        ${SHOWN}
        const rowsKept = ${JSON.stringify(shown)}.every((n) => rows.includes(n)) && !rows.includes(${JSON.stringify(left)});
        return { done: rowsKept && areas.includes(${JSON.stringify(areaId)}) && types.length > 0, areas, types, rows };
      }`,
      'Read how History is narrowed',
      20_000,
    );
    await capture(ctx, 'History after coming back');
    const data = settled.data ?? { areas: [], types: [], rows: [] };
    return {
      roomKept: data.areas.length === 1 && data.areas[0] === areaId,
      typeKept: data.types.length === 1 && data.types[0] === 'binary_sensor/motion',
      rows: data.rows,
      rowsKept: settled.satisfied,
    };
  },

  // The motion sensors this run made go, each from its own settings.
  async removeMotionSensors(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ removed: boolean }> {
    if (!body?.first || !body.second) throw new Error('removeMotionSensors needs both sensors');
    const first = await deleteEntity(ctx, remembered(ctx, `toggle:${body.first}`));
    const second = await deleteEntity(ctx, remembered(ctx, `toggle:${body.second}`));
    return { removed: first && second };
  },
};

export const verbsMeta = {
  showsDevice: { title: 'Read what History draws' },
  openTwo: { title: 'Open the history of two sensors' },
  zoomOneChart: { title: 'Zoom in on one chart' },
  openOne: { title: 'Open the history of a sensor' },
  download: { title: 'Download the data' },
  downloadedHistory: { title: 'Read the downloaded file' },
  zoomedTogether: { title: 'Read the window of every chart' },
  slideWindow: { title: 'Slide the zoomed window' },
  motionSensorInRoom: { title: 'A motion sensor in the room' },
  open: { title: 'Open History' },
  pickRoomOfType: { title: 'Narrow History to a room and a type' },
  pickToday: { title: 'Show today' },
  showsBoth: { title: 'Read what History draws' },
  leavesOut: { title: 'Check the device is left out' },
  leaveAndComeBack: { title: 'Leave History and come back' },
  stillNarrowed: { title: 'Read how History is narrowed' },
  removeMotionSensors: { title: 'Remove the motion sensors' },
};
