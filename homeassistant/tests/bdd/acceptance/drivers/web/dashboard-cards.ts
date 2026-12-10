import type { VerbContext } from '@sageox/attest';

import { addDashboard, chooseCardType, dashboardNamed, dialogsSettled, lastDashboard, openDashboard, searchAndPick, setDashboardYaml, startEditing, stopEditing } from './dashboards.js';
import { attachFile, capture, drag, goto, key, observe, paste, press, read, setSlider, target, type, until, waitFor, wheel } from './home.js';
import { DEVICE_DIALOG, deviceEntry, dialogClosed, openDeviceSettings } from './overview.js';

// Cards on a dashboard that is open: the weather forecast card and its
// details, the thermostat card, and the names an entities card shows. Most
// dashboards are made per run by the dashboard-editor Givens.

const MORE_INFO = 'ha-more-info-dialog';
const WEEKDAY = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/;
const NAME_FIELD = 'input:not([type="checkbox"]):not([type="file"]):not([type="radio"])';

// Readings a scenario names, by device and the reading's own name. Entity ids
// stay in the driver; scenarios use the names people see.
const READINGS: Record<string, Record<string, string>> = {
  Sun: { 'Next dawn': 'sensor.sun_next_dawn' },
};

/**
 * Rename the device from its settings in Settings; an empty name removes the
 * custom name, so the device goes back to the one its integration gave it.
 */
async function renameDevice(ctx: VerbContext, device: string, id: string | null, name: string): Promise<boolean> {
  await openDeviceSettings(ctx, device, id);
  await type(ctx, target(NAME_FIELD, { within: DEVICE_DIALOG }), name, name ? `Name it ${name}` : 'Clear the custom name');
  await press(ctx, target('ha-button', { text: 'Update', within: DEVICE_DIALOG }), 'Press Update');
  // Some releases ask whether to rename the entity IDs too. Keep them:
  // automations depend on them.
  const asked = await until(ctx, `(ha) => ({ done: ha.deepAll('dialog-box').flatMap((d) => ha.deepAll('ha-button[slot="secondaryAction"]', d)).some(ha.visible) })`, 'Check for a question about entity IDs', 2_000);
  if (asked.satisfied) await press(ctx, target('ha-button[slot="secondaryAction"]', { within: 'dialog-box' }), 'Keep the entity IDs');
  await dialogClosed(ctx);
  const saved = await until(
    ctx,
    `() => { const d = document.querySelector('home-assistant').hass.devices[${JSON.stringify(id)}]; return { done: !!d && (d.name_by_user || '') === ${JSON.stringify(name)} }; }`,
    `Wait for the device to be called ${name || 'by its own name'}`,
    10_000,
  );
  return saved.satisfied;
}

/** The forecast rows a weather view shows: the label, then its numbers. */
const CARD_DIALOG = 'hui-dialog-edit-card';
const FLOW = 'dialog-data-entry-flow';

interface PowerSensor {
  name: string;
  entity: string;
}

function powerSensors(ctx: VerbContext): Record<string, PowerSensor> {
  const raw = ctx.state.get('powerSensors');
  return typeof raw === 'string' ? (JSON.parse(raw) as Record<string, PowerSensor>) : {};
}

function powerSensor(ctx: VerbContext, given: string): PowerSensor {
  const known = powerSensors(ctx)[given];
  if (!known) throw new Error(`No power sensor "${given}" was made in this scenario`);
  return known;
}

/**
 * Settings > Helpers > Create helper > Template > Sensor: a power sensor
 * that always reports the given watts, named per run (the instance is shared).
 */
async function createPowerSensor(ctx: VerbContext, name: string, watts: number): Promise<string> {
  await goto(ctx, '/config/helpers', 'Open Helpers');
  const create = target('ha-button', { text: 'Create helper', within: 'ha-config-helpers' });
  await waitFor(ctx, create, 'Wait for Helpers', 20_000);
  await press(ctx, create, 'Press Create helper');
  await press(ctx, target('ha-list-item', { text: 'Template', within: 'dialog-helper-detail' }), 'Choose Template');
  await press(ctx, target('ha-list-item', { text: 'Sensor', within: FLOW }), 'Choose Sensor');
  const nameField = target(NAME_FIELD, { within: 'ha-selector-text' });
  await waitFor(ctx, nameField, 'Wait for the sensor form');
  await type(ctx, nameField, name, `Name it ${name}`);
  // The state template is the only code editor showing; the others sit
  // under the collapsed "Additional options".
  await paste(ctx, target('.cm-content', { within: FLOW }), String(watts), `State: ${watts}`);
  await searchAndPick(ctx, target('ha-combo-box-item', { within: 'ha-device-class-picker' }), 'Power', 'Power', 'Device class');
  await searchAndPick(ctx, target('ha-combo-box-item', { within: 'ha-unit-of-measurement-picker' }), 'W', 'W', 'Unit of measurement');
  await press(ctx, target('ha-button', { text: 'Submit', within: FLOW }), 'Press Submit');
  const finish = target('ha-button', { text: 'Finish', within: FLOW });
  await waitFor(ctx, finish, `Wait for ${name} to be created`, 15_000);
  await press(ctx, finish, 'Press Finish');
  await until(ctx, `(ha) => ({ done: !ha.deepAll('${FLOW}, dialog-helper-detail').flatMap((d) => ha.deepAll('ha-button', d)).some(ha.visible) })`, 'Wait for the helper dialog to close', 10_000);
  await dialogsSettled(ctx);
  const made = await observe<{ entity: string | null }>(
    ctx,
    '/api/states',
    `(states) => { const s = states.find((x) => x.attributes.friendly_name === ${JSON.stringify(name)}); return { done: !!s && Number(s.state) === ${watts}, entity: s ? s.entity_id : null }; }`,
    `Wait for ${name} to report ${watts} W`,
  );
  if (!made.satisfied || !made.data?.entity) throw new Error(`${name} never reported ${watts} W`);
  return made.data.entity;
}

/** Edit mode on the dashboard made last in this scenario. */
async function editingLastDashboard(ctx: VerbContext): Promise<void> {
  const given = lastDashboard(ctx);
  const { editing } = await read<{ editing: boolean }>(
    ctx,
    `(ha) => ({ editing: ha.deepAll('ha-button.exit-edit-mode').some(ha.visible) && location.pathname.startsWith(${JSON.stringify(dashboardNamed(ctx, given).path)}) })`,
    'Is the dashboard in edit mode?',
  );
  if (editing) return;
  await openDashboard(ctx, given);
  await startEditing(ctx);
}

/** Add card > By card > the card type, then its editor. */
async function startCard(ctx: VerbContext, kind: string): Promise<void> {
  await editingLastDashboard(ctx);
  await press(ctx, target('button[aria-label="Add card"]', { within: 'hui-sections-view' }), 'Press Add card', 15_000);
  await chooseCardType(ctx, kind);
}

async function saveCard(ctx: VerbContext, dialog: string): Promise<boolean> {
  const save = target('ha-button[slot="primaryAction"]', { text: 'Save', within: dialog });
  const closed = `(ha) => ({ done: !ha.deepAll('${dialog}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`;
  await press(ctx, save, 'Save');
  // Under load a Save pressed while the editor is still taking in what was
  // just pasted can leave it open; a person presses Save again.
  if (!(await until(ctx, closed, 'Wait for the editor to close', 10_000)).satisfied) {
    await press(ctx, save, 'Save again');
    if (!(await until(ctx, closed, 'Wait for the editor to close', 15_000)).satisfied) return false;
  }
  await dialogsSettled(ctx);
  return true;
}

// Page-side: the alert badge as drawn on the view: its text, and the color
// painted behind it. The badge paints its alert color on a layer under its
// content (ha-badge.alert::before), and that layer is transparent when the
// badge is clear.
const ALERT_BADGE = `
  const alertBadge = (ha) => {
    const view = ha.deepAll('hui-sections-view, hui-masonry-view').find(ha.visible) || document;
    const badge = ha.deepAll('hui-alert-badge', view).find(ha.visible);
    const inner = badge ? ha.deepAll('ha-badge', badge)[0] : null;
    if (!inner) return null;
    const layer = getComputedStyle(inner, '::before');
    const painted = layer.backgroundColor || '';
    const colored = painted !== '' && painted !== 'transparent' && !/rgba\\([^)]*,\\s*0\\)$/.test(painted) && Number(layer.opacity || '1') > 0;
    return { text: (inner.innerText || '').trim(), background: painted, opacity: layer.opacity || '', colored };
  };
`;

// The demo devices of the tile-controls scenario and the tile features each
// tile carries (entity ids stay in the driver).
const TILE_DEVICES: Record<string, { entity: string; features: string[] }> = {
  'Bed Light': { entity: 'light.bed_light', features: ['light-brightness', 'light-color', 'light-effect'] },
  'Living Room Window': { entity: 'cover.living_room_window', features: ['cover-open-close'] },
  'Lounge room': { entity: 'media_player.lounge_room', features: ['media-player-source'] },
};

/**
 * Mark one feature of the tile showing `name` (`type` as in the card's
 * configuration, e.g. light-brightness): several tiles draw the same kind
 * of control, and CSS cannot pick a tile by the name it shows.
 */
async function tileFeature(ctx: VerbContext, name: string, type: string): Promise<string> {
  const marker = Math.random().toString(16).slice(2, 8);
  const tag = `hui-${type}-card-feature`;
  const found = await until(
    ctx,
    `(ha) => {
      const tile = ha.deepAll('hui-tile-card').filter(ha.visible).find((t) => {
        const i = ha.deepAll('ha-tile-info', t)[0];
        const s = i && i.querySelector('[slot="primary"]');
        return String((i && i.primary) || (s && s.innerText) || '').trim() === ${JSON.stringify(name)};
      });
      const feature = tile ? ha.deepAll('${tag}', tile)[0] : null;
      if (feature) feature.setAttribute('data-attest-feature', '${marker}');
      return { done: !!feature };
    }`,
    `Find the ${type} control on the ${name} tile`,
    15_000,
  );
  if (!found.satisfied) throw new Error(`The ${name} tile shows no ${type} control`);
  return `${tag}[data-attest-feature="${marker}"]`;
}

/** Open the drop-down of a tile feature and pick the option. */
async function pickInFeature(ctx: VerbContext, feature: string, option: string): Promise<void> {
  await press(ctx, target('ha-control-select-menu, ha-select, ha-picker-field', { within: feature }), 'Open the list');
  await press(ctx, target('ha-dropdown-item, ha-list-item, ha-md-select-option, ha-list-item-option', { text: option }), `Choose ${option}`);
}

async function stateOf(ctx: VerbContext, entity: string, test: string, label: string, timeoutMs = 10_000): Promise<{ ok: boolean; seen: string }> {
  const r = await observe<{ seen: string }>(
    ctx,
    '/api/states',
    `(states) => { const s = states.find((x) => x.entity_id === ${JSON.stringify(entity)}); const a = s ? s.attributes : {}; return { done: !!s && (${test}), seen: s ? JSON.stringify({ state: s.state, effect: a.effect, source: a.source }) : '' }; }`,
    label,
    timeoutMs,
  );
  return { ok: r.satisfied, seen: r.data?.seen ?? '' };
}

const SENSORS: Record<string, string> = {
  'Outside Temperature': 'sensor.outside_temperature',
  'Outside Humidity': 'sensor.outside_humidity',
};

// Page-side: each chart of the History page (or else of the history graph
// card), with what its legend says and which part of the time range it
// draws, 0-100, as the chart itself holds it.
const HISTORY_CHARTS = `(ha) => {
  const scope = ha.deepAll('ha-panel-history').find(ha.visible) || ha.deepAll('hui-history-graph-card').find(ha.visible);
  const charts = scope ? ha.deepAll('ha-chart-base', scope).filter(ha.visible) : [];
  return {
    charts: charts.map((c) => {
      const legend = ha.deepAll('li', c).filter(ha.visible).map((li) => (li.innerText || '').replace(/\\s+/g, ' ').trim()).filter(Boolean);
      let zoom = null;
      try { zoom = c.chart && c.chart.getOption ? (c.chart.getOption().dataZoom || [])[0] : null; } catch (e) { zoom = null; }
      return { legend, start: zoom && typeof zoom.start === 'number' ? Math.round(zoom.start) : 0, end: zoom && typeof zoom.end === 'number' ? Math.round(zoom.end) : 100 };
    }),
  };
}`;

function forecastProjection(scope: string): string {
  return `(ha) => {
    const roots = ha.deepAll(${JSON.stringify(scope)}).flatMap((c) => [c, ...ha.deepAll('ha-card', c)]).filter(ha.visible);
    const items = roots.flatMap((r) => ha.deepAll('div.forecast-item, div.forecast > div', r)).filter(ha.visible)
      .map((item) => (item.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean));
    return { done: items.length > 0, items: items.slice(0, 12) };
  }`;
}

// Page-side: the chart of the history graph card that has keyboard focus, and
// what its chart reader (Chart2Music) last announced. Home Assistant starts
// the reader only for keyboard focus, and it turns the chart's hidden output
// into a live region (aria-live) once connected. Each announcement is a new
// element carrying its own text and creation time, so a repeat of the same
// words still counts as a new announcement.
const CHART_READER = `(ha) => {
  const card = ha.deepAll('hui-history-graph-card').find(ha.visible);
  const charts = card ? ha.deepAll('ha-chart-base', card).filter(ha.visible) : [];
  const chart = charts.find((c) => { const a = c.shadowRoot && c.shadowRoot.activeElement; return !!a && a.classList.contains('chart'); });
  const output = chart ? chart.shadowRoot.querySelector('.sonification-output') : null;
  const said = output ? [...output.children] : [];
  const last = said.reduce((a, k) => (!a || Number(k.getAttribute('data-created')) >= Number(a.getAttribute('data-created')) ? k : a), null);
  return {
    focused: !!chart,
    chart: chart ? charts.indexOf(chart) : -1,
    reading: !!output && output.hasAttribute('aria-live'),
    at: last ? Number(last.getAttribute('data-created')) : 0,
    text: last ? (last.getAttribute('data-original-text') || '') : '',
  };
}`;

// A marker counts as at a zone when its centre is within this many pixels of
// the zone marker's centre sideways, and no further above it than a zone
// bubble reaches (avatar, padding and tail: about 60 px, with room to spare).
const MAP_ZONE_SLACK_PX = 24;
const MAP_BUBBLE_REACH_PX = 90;

// How many points the keyboard step-through visits.
const CHART_STEPS = 3;

// People and zones a step names, as Home Assistant knows them. Taylor is the
// seeded household member (scripts/ha-fixture.mjs), always at home.
const PEOPLE: Record<string, string> = { 'Taylor Example': 'person.taylor_example' };
const ZONES: Record<string, string> = { Home: 'zone.home' };

function known(table: Record<string, string>, name: string | undefined, what: string): string {
  const id = name ? table[name] : undefined;
  if (!name || !id) throw new Error(`No ${what} is known by the name "${String(name)}"; known: ${Object.keys(table).join(', ')}`);
  return id;
}

// Page-side: the map card's marker for one person and the zone's marker, with
// their centres on screen. A person in a zone sits in that zone's bubble,
// which floats just above the zone's marker; alone, the marker sits on the
// zone's position.
function mapPlaces(person: string): string {
  const part = `marker-${person.replace('.', '-')}`;
  return `(ha) => {
    const card = ha.deepAll('hui-map-card').find(ha.visible);
    const map = card ? ha.deepAll('ha-map', card).find(ha.visible) : null;
    const centre = (el) => { const b = el.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2), w: Math.round(b.width), h: Math.round(b.height) }; };
    const marker = map ? ha.deepAll('ha-entity-marker', map).find((m) => ha.visible(m) && (m.getAttribute('exportparts') || '').split(',').some((p) => p.trim().endsWith(${JSON.stringify(part)}))) : null;
    const zones = map ? ha.deepAll('div.zone-circle', map).filter(ha.visible) : [];
    return { map: !!map, person: marker ? centre(marker) : null, zones: zones.map(centre) };
  }`;
}

export const verbs = {
  // Each day of the forecast shows a high and a low.
  async highsAndLows(ctx: VerbContext): Promise<{ days: number; withHighAndLow: number; daily: boolean; allHaveBoth: boolean }> {
    await waitFor(ctx, target('hui-weather-forecast-card'), 'Wait for the weather card', 20_000);
    const drawn = await until<{ items: string[][] }>(ctx, forecastProjection('hui-weather-forecast-card'), 'Read the forecast on the card', 15_000);
    const items = drawn.data?.items ?? [];
    const withHighAndLow = items.filter((lines) => lines.filter((l) => /-?\d+(\.\d+)?°/.test(l)).length >= 2).length;
    return { days: items.length, withHighAndLow, daily: items.length > 1 && items.every((lines) => WEEKDAY.test(lines[0] ?? '')), allHaveBoth: items.length > 0 && withHighAndLow === items.length };
  },

  async openWeatherDetails(ctx: VerbContext, body?: { card?: string }): Promise<{ opened: boolean }> {
    const name = body?.card;
    if (!name) throw new Error('openWeatherDetails needs the card name');
    await press(ctx, target('ha-card', { textIncludes: name, within: 'hui-weather-forecast-card' }), `Open the details of ${name}`);
    await waitFor(ctx, target('more-info-weather', { within: MORE_INFO }), 'Wait for the weather details');
    return { opened: true };
  },

  async chooseHourly(ctx: VerbContext): Promise<{ chosen: boolean }> {
    await press(ctx, target('ha-tab-group-tab', { text: 'Hourly', within: 'more-info-weather' }), 'Choose Hourly');
    return { chosen: true };
  },

  // Hourly rows are labelled with times; daily ones with weekdays.
  async hourlyShown(ctx: VerbContext): Promise<{ labels: string[]; hourly: boolean }> {
    const drawn = await until<{ items: string[][] }>(
      ctx,
      `(ha) => {
        const root = ha.deepAll('more-info-weather').find(ha.visible);
        const items = root ? ha.deepAll('div.forecast-item', root).filter(ha.visible).map((i) => (i.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean)) : [];
        const labels = items.map((lines) => lines[0] || '');
        return { done: labels.length > 0 && labels.every((l) => !${WEEKDAY.toString()}.test(l)), items: items.slice(0, 12) };
      }`,
      'Wait for the hourly forecast',
      10_000,
    );
    await waitFor(ctx, target('more-info-weather'), 'The forecast in the details');
    const labels = (drawn.data?.items ?? []).map((lines) => lines[0] ?? '');
    return { labels, hourly: drawn.satisfied && labels.some((l) => /\d/.test(l)) };
  },

  // The card's own minus and plus, pressed one step at a time until the
  // target it shows is the one asked for.
  async setThermostat(ctx: VerbContext, body?: { thermostat?: string; degrees?: number | string }): Promise<{ target: number | null; reached: boolean }> {
    const wanted = Number(body?.degrees);
    if (!body?.thermostat || !Number.isFinite(wanted)) throw new Error('setThermostat needs the thermostat and the degrees');
    // A details dialog left open from an earlier step sits over the card.
    const { details } = await read<{ details: boolean }>(ctx, `(ha) => ({ details: ha.deepAll('${MORE_INFO}').some((d) => ha.deepAll('button[aria-label="Close"]', d).some(ha.visible)) })`, 'Is a details dialog open?');
    if (details) await press(ctx, target('button[aria-label="Close"]', { within: MORE_INFO }), 'Close the details');
    await waitFor(ctx, target('hui-thermostat-card'), `Wait for the ${body.thermostat} card`, 20_000);
    const shown = async () => {
      const { value } = await read<{ value: number | null }>(
        ctx,
        `(ha) => { const card = ha.deepAll('hui-thermostat-card').find(ha.visible); const big = card && ha.deepAll('ha-big-number', card).find(ha.visible); return { value: big && typeof big.value === 'number' ? big.value : null }; }`,
        'Read the target the card shows',
      );
      return value;
    };
    let now = await shown();
    for (let i = 0; i < 40 && now !== null && now !== wanted; i += 1) {
      const which = now < wanted ? 'last-child' : 'first-child';
      await press(ctx, target(`div.buttons > ha-outlined-icon-button:${which}`, { within: 'hui-thermostat-card' }), now < wanted ? 'Press plus' : 'Press minus');
      now = await shown();
    }
    await waitFor(ctx, target('hui-thermostat-card'), `The ${body.thermostat} card`);
    return { target: now, reached: now === wanted };
  },

  // --- Photos from the computer -----------------------------------------------

  // The view's own settings (the pencil on its tab) > Background > Add
  // picture opens the computer's file chooser; the photo comes from the
  // corpus (tests/bdd/acceptance/fixtures/). The dashboard stays in edit mode.
  async backgroundFromComputer(ctx: VerbContext, body?: { photo?: string }): Promise<{ photo: string; previewed: boolean; saved: boolean }> {
    const photo = String(body?.photo);
    await editingLastDashboard(ctx);
    const dialog = 'hui-dialog-edit-view';
    await press(ctx, target('ha-icon-button.edit-icon.view'), 'Edit the view');
    await press(ctx, target('ha-tab-group-tab', { text: 'Background', within: dialog }), 'Open Background');
    await attachFile(ctx, target('ha-button', { text: 'Add picture', within: dialog }), photo, `Add ${photo} from the computer`);
    const previewed = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('img', ha.deepAll('${dialog}')[0] || document).some((i) => ha.visible(i) && i.complete && i.naturalWidth > 0) })`,
      `Wait for ${photo} to show as the background`,
      20_000,
    );
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: dialog }), 'Save the view');
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${dialog}').flatMap((d) => ha.deepAll('ha-button', d)).some(ha.visible) })`, 'Wait for the view settings to close', 10_000);
    await dialogsSettled(ctx);
    return { photo, previewed: previewed.satisfied, saved: closed.satisfied };
  },

  // A fresh load: the view draws an uploaded picture behind its cards.
  async backgroundShown(ctx: VerbContext): Promise<{ image: string; shown: boolean }> {
    const { path, title } = dashboardNamed(ctx, lastDashboard(ctx));
    await goto(ctx, path, `Open ${title} afresh`);
    const seen = await until<{ image: string }>(
      ctx,
      `(ha) => {
        const layers = ha.deepAll('hui-view-background, hui-view-container, hui-view').map((el) => getComputedStyle(el).backgroundImage || '').filter((b) => b && b !== 'none');
        const pseudo = ha.deepAll('hui-view-background, hui-view-container').map((el) => getComputedStyle(el, '::before').backgroundImage || '').filter((b) => b && b !== 'none');
        const image = [...layers, ...pseudo].find((b) => /url\\(/.test(b)) || '';
        return { done: /\\/api\\/image\\/serve\\//.test(image), image };
      }`,
      'Look for the background picture',
      20_000,
    );
    await waitFor(ctx, target('hui-root'), `${title} with its background`);
    return { image: seen.data?.image ?? '', shown: seen.satisfied };
  },

  // --- Charts --------------------------------------------------------------------

  // Add card > By card > History graph, the sensors listed in its code view.
  async addHistoryGraph(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ added: boolean }> {
    const ids = [body?.first, body?.second].map((n) => {
      const id = n ? SENSORS[n] : undefined;
      if (!id) throw new Error(`No sensor "${String(n)}" is known; known: ${Object.keys(SENSORS).join(', ')}`);
      return id;
    });
    await startCard(ctx, 'History graph');
    await press(ctx, target('ha-button', { text: 'Show code editor', within: CARD_DIALOG }), 'Show the code editor');
    // The title also draws the card's History link: the control before the
    // first chart, where a keyboard user tabs in from.
    const yaml = ['type: history-graph', 'title: Climate', 'hours_to_show: 24', 'entities:', ...ids.map((id) => `  - ${id}`), ''].join('\n');
    await paste(ctx, target('.cm-content', { within: CARD_DIALOG }), yaml, 'Enter the sensors');
    const added = await saveCard(ctx, CARD_DIALOG);
    if (added) await stopEditing(ctx);
    return { added };
  },

  async historyCharts(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ charts: { legend: string[]; start: number; end: number }[]; separate: boolean; namesAndUnits: boolean }> {
    const first = String(body?.first);
    const second = String(body?.second);
    const seen = await until<{ charts: { legend: string[]; start: number; end: number }[] }>(
      ctx,
      `(ha) => { const r = (${HISTORY_CHARTS})(ha); const has = (c, n) => c.legend.some((l) => l.startsWith(n)); return { ...r, done: r.charts.length === 2 && r.charts.some((c) => has(c, ${JSON.stringify(first)})) && r.charts.some((c) => has(c, ${JSON.stringify(second)})) }; }`,
      'Read the charts',
      20_000,
    );
    await waitFor(ctx, target('hui-history-graph-card'), 'The history graph');
    const charts = seen.data?.charts ?? [];
    // Each legend entry names the sensor and shows its reading with a unit
    // (°C, %).
    const namesAndUnits = charts.length === 2 && charts.every((c) => c.legend.some((l) => /^Outside \w+ .*\d.*(°C|%)/.test(l)));
    return { charts, separate: seen.satisfied, namesAndUnits };
  },

  // History, both sensors: the mouse wheel over the first chart, with
  // Control held (HA's charts scroll the page otherwise). The history graph
  // card zooms each chart on its own; History zooms its charts together.
  async zoomInHistory(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ charts: number }> {
    const ids = [body?.first, body?.second].map((n) => {
      const id = n ? SENSORS[n] : undefined;
      if (!id) throw new Error(`No sensor "${String(n)}" is known; known: ${Object.keys(SENSORS).join(', ')}`);
      return id;
    });
    await goto(ctx, `/history?entity_id=${ids.join(',')}`, 'Open History for both sensors');
    const marker = Math.random().toString(16).slice(2, 8);
    const ready = await until<{ charts: number }>(
      ctx,
      `(ha) => {
        const panel = ha.deepAll('ha-panel-history').find(ha.visible);
        const charts = panel ? ha.deepAll('ha-chart-base', panel).filter(ha.visible) : [];
        if (charts.length >= 2) charts[0].setAttribute('data-attest-chart', '${marker}');
        return { done: charts.length >= 2, charts: charts.length };
      }`,
      'Wait for a chart per sensor',
      20_000,
    );
    if (!ready.satisfied) throw new Error(`History drew ${ready.data?.charts ?? 0} charts for the two sensors`);
    await wheel(ctx, target(`ha-chart-base[data-attest-chart="${marker}"]`), { deltaY: -300, modifiers: ['Control'] }, 'Zoom into the first chart with the mouse wheel');
    return { charts: ready.data?.charts ?? 0 };
  },

  async chartsZoomedTogether(ctx: VerbContext): Promise<{ charts: { start: number; end: number }[]; zoomed: boolean; together: boolean }> {
    const seen = await until<{ charts: { legend: string[]; start: number; end: number }[] }>(
      ctx,
      `(ha) => { const r = (${HISTORY_CHARTS})(ha); return { ...r, done: r.charts.length === 2 && r.charts.every((c) => c.end - c.start < 100) }; }`,
      'Wait for the charts to zoom',
      10_000,
    );
    await waitFor(ctx, target('ha-chart-base'), 'The zoomed charts');
    const charts = (seen.data?.charts ?? []).map((c) => ({ start: c.start, end: c.end }));
    const together = charts.length === 2 && Math.abs(charts[0].start - charts[1].start) <= 1 && Math.abs(charts[0].end - charts[1].end) <= 1;
    return { charts, zoomed: seen.satisfied, together };
  },

  // A fresh load, then Tab from the card's History link into its first chart,
  // as a keyboard user does: Home Assistant starts the chart reader only for
  // keyboard focus. Each right arrow then steps to the next point.
  async stepThroughChart(ctx: VerbContext): Promise<{ reading: boolean; steps: number; announcements: string[] }> {
    const { path, title } = dashboardNamed(ctx, lastDashboard(ctx));
    await goto(ctx, path, `Open ${title}`);
    const drawn = await until(ctx, `(ha) => { const r = (${HISTORY_CHARTS})(ha); return { ...r, done: r.charts.length === 2 }; }`, 'Wait for the charts', 20_000);
    if (!drawn.satisfied) throw new Error(`${title} never drew its two charts`);
    await key(ctx, 'Tab', 'Tab from the History link into the first chart', target('h1.card-header a', { within: 'hui-history-graph-card' }));
    const started = await until<{ at: number }>(ctx, `(ha) => { const r = (${CHART_READER})(ha); return { ...r, done: r.focused && r.reading }; }`, 'Wait for the chart to start reading out its points', 15_000);
    const announcements: string[] = [];
    if (started.satisfied) {
      let at = started.data?.at ?? 0;
      for (let step = 1; step <= CHART_STEPS; step += 1) {
        await key(ctx, 'ArrowRight', `Step to the next point (${step} of ${CHART_STEPS})`);
        const heard = await until<{ at: number; text: string }>(ctx, `(ha) => { const r = (${CHART_READER})(ha); return { ...r, done: r.focused && r.at > ${at} && r.text !== '' }; }`, `Wait for point ${step} to be announced`, 5_000);
        if (!heard.satisfied || !heard.data) break;
        at = heard.data.at;
        announcements.push(heard.data.text);
      }
    }
    ctx.state.set('chartAnnouncements', JSON.stringify(announcements));
    return { reading: started.satisfied, steps: announcements.length, announcements };
  },

  // Every step announced a point of its own: a time and a value, and never
  // the same as the step before.
  async chartStepsAnnounced(ctx: VerbContext): Promise<{ announcements: string[]; steps: number; timeAndValue: boolean; eachNew: boolean }> {
    const raw = ctx.state.get('chartAnnouncements');
    const announcements = typeof raw === 'string' ? (JSON.parse(raw) as string[]) : [];
    await capture(ctx, 'The chart after stepping through it');
    const timeAndValue = announcements.length > 0 && announcements.every((text) => /\d{1,2}:\d{2}/.test(text) && /,\s*-?\d+(?:[.,]\d+)?[^,]*$/.test(text));
    const eachNew = announcements.every((text, i) => i === 0 || text !== announcements[i - 1]);
    return { announcements, steps: announcements.length, timeAndValue, eachNew };
  },

  // --- Maps ---------------------------------------------------------------------------

  // Read-only: where Home Assistant says the person is. Taylor is seeded at
  // home on every set-up instance; nothing here moves them.
  async personAtHome(ctx: VerbContext, body?: { person?: string }): Promise<{ person: string; state: string; home: boolean }> {
    const person = known(PEOPLE, body?.person, 'person');
    const seen = await stateOf(ctx, person, `s.state === 'home'`, `Check ${body?.person} is at home`);
    await capture(ctx, `${body?.person} at home`);
    const state = seen.seen ? String((JSON.parse(seen.seen) as { state?: string }).state ?? '') : '';
    return { person: String(body?.person), state, home: seen.ok };
  },

  // Add card > By card > Map, the person and the zone listed in its code view.
  async addMapCard(ctx: VerbContext, body?: { person?: string; zone?: string }): Promise<{ added: boolean }> {
    const person = known(PEOPLE, body?.person, 'person');
    const zone = known(ZONES, body?.zone, 'zone');
    await startCard(ctx, 'Map');
    await press(ctx, target('ha-button', { text: 'Show code editor', within: CARD_DIALOG }), 'Show the code editor');
    const yaml = ['type: map', 'entities:', `  - ${person}`, `  - ${zone}`, ''].join('\n');
    await paste(ctx, target('.cm-content', { within: CARD_DIALOG }), yaml, `Show ${body?.person} and the zone ${body?.zone}`);
    const added = await saveCard(ctx, CARD_DIALOG);
    if (added) await stopEditing(ctx);
    return { added };
  },

  // A fresh load of the dashboard: the map card draws the person, and the
  // person is at the zone (in its bubble just above it, or on it).
  async personOnMapCard(ctx: VerbContext, body?: { person?: string; zone?: string }): Promise<{ drawn: boolean; zoneShown: boolean; atZone: boolean; dx: number | null; dy: number | null }> {
    const person = known(PEOPLE, body?.person, 'person');
    known(ZONES, body?.zone, 'zone');
    const { path, title } = dashboardNamed(ctx, lastDashboard(ctx));
    await goto(ctx, path, `Open ${title}`);
    const seen = await until<{ person: { x: number; y: number } | null; zones: { x: number; y: number; h: number }[] }>(
      ctx,
      `(ha) => { const r = (${mapPlaces(person)})(ha); return { ...r, done: !!r.person && r.zones.length === 1 }; }`,
      `Look for ${body?.person} on the map card`,
      20_000,
    );
    await waitFor(ctx, target('ha-map', { within: 'hui-map-card' }), 'The map card');
    const marker = seen.data?.person ?? null;
    const zoneMarker = seen.data?.zones?.[0] ?? null;
    const dx = marker && zoneMarker ? marker.x - zoneMarker.x : null;
    const dy = marker && zoneMarker ? zoneMarker.y - marker.y : null;
    // On the zone, or in its bubble: centred over it and at most a bubble's
    // height above it (the bubble's tail points at the zone).
    const atZone = dx !== null && dy !== null && Math.abs(dx) <= MAP_ZONE_SLACK_PX && dy >= -MAP_ZONE_SLACK_PX && dy <= MAP_BUBBLE_REACH_PX;
    return { drawn: !!marker, zoneShown: !!zoneMarker, atZone, dx, dy };
  },

  // --- Controls on tile cards -------------------------------------------------------

  async dashboardWithTileControls(ctx: VerbContext, body?: { title?: string; light?: string; cover?: string; player?: string }): Promise<{ title: string; path: string; ready: boolean }> {
    const names = [body?.light, body?.cover, body?.player];
    if (!body?.title || names.some((n) => !n || !TILE_DEVICES[n])) throw new Error(`dashboardWithTileControls needs the dashboard and a light, a cover and a player of: ${Object.keys(TILE_DEVICES).join(', ')}`);
    const tiles = names.flatMap((n) => {
      const d = TILE_DEVICES[n as string];
      return ['          - type: tile', `            entity: ${d.entity}`, '            features:', ...d.features.map((f) => `              - type: ${f}`)];
    });
    const yaml = ['views:', '  - title: Home', '    path: home', '    type: sections', '    sections:', '      - type: grid', '        cards:', ...tiles, ''].join('\n');
    const { title, path } = await addDashboard(ctx, body.title, 'New dashboard from scratch');
    await setDashboardYaml(ctx, body.title, yaml);
    await openDashboard(ctx, body.title);
    return { title, path, ready: true };
  },

  // The light's brightness slider on its tile, dragged to the percent.
  async dimFromTile(ctx: VerbContext, body?: { light?: string; percent?: number | string }): Promise<{ value: number | null; reached: boolean }> {
    const light = String(body?.light);
    const percent = Number(body?.percent);
    const feature = await tileFeature(ctx, light, 'light-brightness');
    const { value } = await setSlider(ctx, target('ha-control-slider', { within: feature }), percent, `Slide ${light} to ${percent}%`);
    // A pixel lands on the nearest whole percent either side.
    return { value, reached: value !== null && Math.abs(value - percent) <= 1 };
  },

  // The tile's color strip runs through the hues (0-360 degrees); blue sits
  // at 240.
  async colorFromTile(ctx: VerbContext, body?: { light?: string; color?: string }): Promise<{ value: number | null }> {
    const light = String(body?.light);
    const hues: Record<string, number> = { red: 0, yellow: 60, green: 120, cyan: 180, blue: 240, purple: 300 };
    const hue = hues[String(body?.color)];
    if (hue === undefined) throw new Error(`No hue is known for "${String(body?.color)}"; known: ${Object.keys(hues).join(', ')}`);
    const feature = await tileFeature(ctx, light, 'light-color');
    // The strip is a scrubber: it scrolls under a fixed marker, so a drag
    // moves the hue by how far the hand moves, not to a point on the strip.
    // Like a person, this nudges it once to feel how far it moves, then
    // drags by what is left, until the hue is within the color check's
    // tolerance.
    const strip = target('ha-control-scrubber', { within: feature });
    const hueNow = async (): Promise<number | null> => {
      const { value } = await read<{ value: number | null }>(
        ctx,
        `(ha) => { const el = ha.deepAll('ha-control-scrubber', ha.deepAll('${feature}')[0] || document)[0]; const slider = el ? ha.deepAll('[role="slider"]', el)[0] : null; const v = slider ? Number(slider.getAttribute('aria-valuenow')) : el ? Number(el.value) : NaN; return { value: Number.isFinite(v) ? v : null }; }`,
        'Read the hue',
      );
      return value;
    };
    const gap = (from: number, to: number) => ((to - from) % 360 + 540) % 360 - 180;
    let before = await hueNow();
    await drag(ctx, strip, { dx: 40, dy: 0 }, 'Nudge the color strip');
    let value = await hueNow();
    const perPx = before !== null && value !== null && gap(before, value) !== 0 ? gap(before, value) / 40 : null;
    for (let attempt = 0; perPx !== null && value !== null && Math.abs(gap(value, hue)) > 10 && attempt < 3; attempt += 1) {
      before = value;
      await drag(ctx, strip, { dx: Math.round(gap(value, hue) / perPx), dy: 0 }, `Drag the color strip to ${String(body?.color)}`);
      value = await hueNow();
    }
    return { value };
  },

  async effectFromTile(ctx: VerbContext, body?: { light?: string; effect?: string }): Promise<{ picked: boolean }> {
    const light = String(body?.light);
    const feature = await tileFeature(ctx, light, 'light-effect');
    await pickInFeature(ctx, feature, String(body?.effect));
    return { picked: true };
  },

  async lightEffect(ctx: VerbContext, body?: { light?: string; effect?: string }): Promise<{ running: boolean; seen: string }> {
    const d = TILE_DEVICES[String(body?.light)];
    if (!d) throw new Error(`No light "${String(body?.light)}" is known`);
    const effect = String(body?.effect).toLowerCase();
    const r = await stateOf(ctx, d.entity, `s.state === 'on' && String(a.effect || '').toLowerCase() === ${JSON.stringify(effect)}`, `Wait for ${String(body?.light)} to run ${effect}`);
    return { running: r.ok, seen: r.seen };
  },

  async openCoverFromTile(ctx: VerbContext, body?: { cover?: string }): Promise<{ pressed: boolean }> {
    const cover = String(body?.cover);
    const feature = await tileFeature(ctx, cover, 'cover-open-close');
    await press(ctx, target('button[aria-label="Open cover"]', { within: feature }), `Open ${cover}`);
    // A window with a position travels for several seconds; a person waits
    // for it to finish before looking.
    const entity = TILE_DEVICES[cover]?.entity;
    if (entity) await stateOf(ctx, entity, `s.state === 'open'`, `Wait for ${cover} to finish opening`, 30_000);
    return { pressed: true };
  },

  async sourceFromTile(ctx: VerbContext, body?: { player?: string; source?: string }): Promise<{ picked: boolean }> {
    const player = String(body?.player);
    const feature = await tileFeature(ctx, player, 'media-player-source');
    await pickInFeature(ctx, feature, String(body?.source));
    return { picked: true };
  },

  async playerSource(ctx: VerbContext, body?: { player?: string; source?: string }): Promise<{ playing: boolean; seen: string }> {
    const d = TILE_DEVICES[String(body?.player)];
    if (!d) throw new Error(`No player "${String(body?.player)}" is known`);
    const r = await stateOf(ctx, d.entity, `a.source === ${JSON.stringify(String(body?.source))}`, `Wait for ${String(body?.player)} to play from ${String(body?.source)}`);
    return { playing: r.ok, seen: r.seen };
  },

  // --- Newer cards and badges ---------------------------------------------------

  async makePowerSensors(ctx: VerbContext, body?: { names?: string[]; watts?: (string | number)[] }): Promise<{ created: number }> {
    const names = (body?.names ?? []).filter(Boolean);
    const watts = (body?.watts ?? []).map(Number);
    if (names.length === 0 || names.length !== watts.length || watts.some((w) => !Number.isFinite(w))) throw new Error('makePowerSensors needs as many watts as names');
    const tagged = Math.random().toString(16).slice(2, 6);
    const made: Record<string, PowerSensor> = {};
    for (const [i, given] of names.entries()) {
      const name = `${given} ${tagged}`;
      made[given] = { name, entity: await createPowerSensor(ctx, name, watts[i]) };
    }
    ctx.state.set('powerSensors', JSON.stringify(made));
    return { created: Object.keys(made).length };
  },

  // The card editor's code view takes the list of sensors.
  async addDistributionCard(ctx: VerbContext, body?: { names?: string[] }): Promise<{ added: boolean }> {
    const sensors = (body?.names ?? []).filter(Boolean).map((given) => powerSensor(ctx, given));
    if (sensors.length === 0) throw new Error('addDistributionCard needs the sensors');
    await startCard(ctx, 'Distribution');
    await press(ctx, target('ha-button', { text: 'Show code editor', within: CARD_DIALOG }), 'Show the code editor');
    const yaml = ['type: distribution', 'entities:', ...sensors.map((s) => `  - ${s.entity}`), ''].join('\n');
    await paste(ctx, target('.cm-content', { within: CARD_DIALOG }), yaml, 'Enter the sensors');
    return { added: await saveCard(ctx, CARD_DIALOG) };
  },

  // One bar, a part per sensor; each part's width is its share of the total.
  async distributionShown(ctx: VerbContext, body?: { largest?: string }): Promise<{ parts: { label: string; share: number }[]; count: number; largestShown: string; largestIsExpected: boolean }> {
    const expected = powerSensor(ctx, String(body?.largest)).name;
    const drawn = await until<{ parts: { label: string; share: number }[] }>(
      ctx,
      `(ha) => {
        const card = ha.deepAll('hui-distribution-card').find(ha.visible);
        if (!card) return { done: false, parts: [] };
        const segments = ha.deepAll('div.bar > div[id^="segment-"]', card).filter((s) => s.style.display !== 'none');
        const labels = ha.deepAll('ul.legend li', card).map((li) => ((ha.deepAll('span.label', li)[0] || li).innerText || '').split('\\n')[0].trim());
        const parts = segments.map((s, i) => ({ label: labels[i] || '', share: Math.round(parseFloat(s.style.width) * 10) / 10 }));
        return { done: parts.length > 0 && parts.every((p) => p.share > 0), parts };
      }`,
      'Read the parts of the bar',
      15_000,
    );
    const parts = drawn.data?.parts ?? [];
    const largest = parts.reduce<{ label: string; share: number } | null>((best, p) => (!best || p.share > best.share ? p : best), null);
    return { parts, count: parts.length, largestShown: largest?.label ?? '', largestIsExpected: !!largest && largest.label.startsWith(expected) };
  },

  // Tap behavior "Navigate", then the place to go: the dashboard picked from
  // the list.
  async addShortcutCard(ctx: VerbContext, body?: { to?: string }): Promise<{ added: boolean }> {
    const to = body?.to;
    if (!to) throw new Error('addShortcutCard needs where it goes');
    await startCard(ctx, 'Shortcut');
    await searchAndPick(ctx, target('ha-combo-box-item', { textIncludes: '/home', within: CARD_DIALOG }), to, to, 'where the shortcut goes');
    await until(ctx, `(ha) => ({ done: ha.deepAll('hui-shortcut-card', ha.deepAll('${CARD_DIALOG}')[0] || document).some((c) => (c.innerText || ha.deepAll('ha-card', c).map((x) => x.innerText).join(' ')).includes(${JSON.stringify(to)})) })`, `Wait for the preview to show ${to}`, 10_000);
    return { added: await saveCard(ctx, CARD_DIALOG) };
  },

  // The card's title and icon against the dashboard's own: the title the
  // sidebar shows and the icon Home Assistant gives it.
  async shortcutShows(ctx: VerbContext, body?: { to?: string }): Promise<{ title: string; icon: string; dashboardIcon: string; matches: boolean }> {
    const to = String(body?.to);
    const seen = await until<{ title: string; icon: string; dashboardIcon: string }>(
      ctx,
      `(ha) => {
        const view = ha.deepAll('hui-sections-view, hui-masonry-view').find(ha.visible) || document;
        const card = ha.deepAll('hui-shortcut-card', view).find(ha.visible);
        const title = card ? ((ha.deepAll('ha-card', card)[0] || card).innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean)[0] || '' : '';
        const iconEl = card ? ha.deepAll('ha-icon, ha-state-icon', card).find(ha.visible) : null;
        const icon = iconEl ? String(iconEl.icon || iconEl.getAttribute('icon') || '') : '';
        // The icon Home Assistant gives the dashboard itself (its panel).
        const panels = Object.values(document.querySelector('home-assistant').hass.panels || {});
        const panel = panels.find((p) => p.url_path === ${JSON.stringify(to.toLowerCase())});
        const dashboardIcon = panel && panel.icon ? String(panel.icon) : '';
        return { done: title === ${JSON.stringify(to)} && icon !== '' && icon === dashboardIcon, title, icon, dashboardIcon };
      }`,
      `Read the shortcut to ${to}`,
      10_000,
    );
    const d = seen.data ?? { title: '', icon: '', dashboardIcon: '' };
    return { ...d, matches: seen.satisfied };
  },

  async addAlertBadge(ctx: VerbContext, body?: { entity?: string }): Promise<{ added: boolean }> {
    const entity = body?.entity;
    if (!entity) throw new Error('addAlertBadge needs the entity');
    await editingLastDashboard(ctx);
    await press(ctx, target('button[aria-label="Add badge"]', { within: 'hui-view-badges' }), 'Press Add badge');
    await press(ctx, target('ha-tab-group-tab', { text: 'By badge', within: 'hui-dialog-create-badge' }), 'Switch to By badge');
    await press(ctx, target('div.badge', { text: 'Alert', within: 'hui-badge-picker' }), 'Choose Alert');
    const field = target('ha-combo-box-item', { within: 'ha-entity-picker' });
    await waitFor(ctx, field, 'Wait for the badge editor');
    await searchAndPick(ctx, field, entity.split(' ')[0], entity, 'the entity picker');
    return { added: await saveCard(ctx, 'hui-dialog-edit-badge') };
  },

  // From the window's own dialog: its Open or Close button (a window that can
  // also stop shows three buttons, not a switch).
  async setWindow(ctx: VerbContext, body?: { cover?: string; open?: boolean }): Promise<{ cover: string; state: string; done: boolean }> {
    const cover = body?.cover;
    if (!cover || typeof body?.open !== 'boolean') throw new Error('setWindow needs the window and whether to open it');
    const wanted = body.open ? 'open' : 'closed';
    const found = await observe<{ id: string | null; state: string | null }>(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((x) => x.entity_id.startsWith('cover.') && x.attributes.friendly_name === ${JSON.stringify(cover)}); return { done: true, id: s ? s.entity_id : null, state: s ? s.state : null }; }`,
      `Find ${cover}`,
    );
    if (!found.data?.id) throw new Error(`No window is called "${cover}"`);
    if (found.data.state !== wanted) {
      await goto(ctx, `/config/entities?more-info-entity-id=${found.data.id}`, `Open the dialog of ${cover}`);
      // A window that can only open, stop and close shows those buttons; one
      // with a position shows a position slider instead (0 % is closed).
      const label = body.open ? 'Open cover' : 'Close cover';
      const shown = await until<{ buttons: boolean; slider: boolean }>(
        ctx,
        `(ha) => {
          const d = ha.deepAll('ha-more-info-dialog')[0];
          const buttons = !!d && ha.deepAll('button[aria-label="${label}"]', d).some(ha.visible);
          const slider = !!d && ha.deepAll('ha-state-control-cover-position ha-control-slider, ha-state-control-cover-position', d).some(ha.visible);
          return { done: buttons || slider, buttons, slider };
        }`,
        `Wait for the controls of ${cover}`,
        15_000,
      );
      if (shown.data?.buttons) await press(ctx, target(`button[aria-label="${label}"]`, { within: 'ha-more-info-dialog' }), `${body.open ? 'Open' : 'Close'} ${cover}`);
      else await setSlider(ctx, target('ha-control-slider', { within: 'ha-state-control-cover-position' }), body.open ? 100 : 0, `Slide ${cover} ${body.open ? 'open' : 'closed'}`);
    }
    const now = await observe<{ state: string | null }>(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((x) => x.entity_id === ${JSON.stringify(found.data.id)}); return { done: !!s && s.state === '${wanted}', state: s ? s.state : null }; }`,
      `Wait for ${cover} to be ${wanted}`,
      // A window with a position travels for several seconds.
      30_000,
    );
    return { cover, state: now.data?.state ?? '', done: now.satisfied };
  },

  // Opens the dashboard fresh: the badge must follow Home Assistant.
  async alertBadgeShows(ctx: VerbContext, body?: { state?: string; alerting?: boolean }): Promise<{ text: string; background: string; opacity: string; colored: boolean; matches: boolean }> {
    const state = String(body?.state);
    const wantColored = body?.alerting !== false;
    await openDashboard(ctx, lastDashboard(ctx));
    const seen = await until<{ text: string; background: string; opacity: string; colored: boolean }>(
      ctx,
      `(ha) => {
        ${ALERT_BADGE}
        const b = alertBadge(ha);
        if (!b) return { done: false, text: '', background: '', opacity: '', colored: false };
        return { done: b.text === ${JSON.stringify(state)} && b.colored === ${wantColored}, ...b };
      }`,
      `Read the badge: ${state}`,
      15_000,
    );
    const d = seen.data ?? { text: '', background: '', opacity: '', colored: false };
    return { ...d, matches: seen.satisfied };
  },

  // --- Names on cards -----------------------------------------------------------

  // The device starts with the name its integration gave it (an earlier run
  // may have left a custom one), and the card lists the reading with no name
  // of its own, so the name shown is Home Assistant's.
  async dashboardWithEntitiesCard(ctx: VerbContext, body?: { title?: string; device?: string; reading?: string }): Promise<{ title: string; path: string; ready: boolean }> {
    if (!body?.title || !body.device || !body.reading) throw new Error('dashboardWithEntitiesCard needs the dashboard, the device and the reading');
    const entity = READINGS[body.device]?.[body.reading];
    if (!entity) throw new Error(`No reading "${body.reading}" of a device "${body.device}" is known`);
    const found = await deviceEntry(ctx, body.device, 'integration');
    if (!found.id) throw new Error(`No device was named "${body.device}" by its integration`);
    if (found.customName && !(await renameDevice(ctx, found.customName, found.id, ''))) throw new Error(`${body.device} kept the custom name "${found.customName}"`);
    const yaml = ['views:', '  - title: Home', '    path: home', '    type: sections', '    sections:', '      - type: grid', '        cards:', '          - type: entities', '            entities:', `              - ${entity}`, ''].join('\n');
    const { title, path } = await addDashboard(ctx, body.title, 'New dashboard from scratch');
    await setDashboardYaml(ctx, body.title, yaml);
    return { title, path, ready: true };
  },

  async renameDevice(ctx: VerbContext, body?: { device?: string; name?: string }): Promise<{ device: string; renamed: boolean }> {
    if (!body?.device || body.name === undefined) throw new Error('renameDevice needs the device and its new name');
    const found = await deviceEntry(ctx, body.device);
    if (!found.id) throw new Error(`No device is called "${body.device}"`);
    return { device: body.device, renamed: await renameDevice(ctx, body.device, found.id, body.name) };
  },

  // Opens the dashboard fresh: the name must come from Home Assistant, after
  // the device changed, without anyone touching the card.
  async entitiesCardReads(ctx: VerbContext, body?: { title?: string; name?: string }): Promise<{ names: string[]; reads: boolean }> {
    if (!body?.title || !body.name) throw new Error('entitiesCardReads needs the dashboard and the name');
    const { title, path } = dashboardNamed(ctx, body.title);
    await goto(ctx, path, `Open ${title}`);
    const seen = await until<{ names: string[] }>(
      ctx,
      `(ha) => {
        const names = ha.deepAll('hui-entities-card').flatMap((c) => ha.deepAll('hui-generic-entity-row', c)).filter(ha.visible)
          .map((row) => ha.deepAll('div.info', row).map((i) => (i.innerText || '').split('\\n')[0].trim())[0] || '');
        return { done: names.includes(${JSON.stringify(body.name)}), names };
      }`,
      `Look for "${body.name}" on the entities card`,
      15_000,
    );
    await waitFor(ctx, target('hui-entities-card'), 'The entities card');
    return { names: seen.data?.names ?? [], reads: seen.satisfied };
  },
};

export const verbsMeta = {
  highsAndLows: { title: 'Read the forecast on the weather card' },
  openWeatherDetails: { title: 'Open the weather details' },
  chooseHourly: { title: 'Choose the hourly forecast' },
  hourlyShown: { title: 'Read the forecast in the details' },
  setThermostat: { title: 'Set the thermostat from its card' },
  dashboardWithEntitiesCard: { title: 'Make a dashboard with an entities card for a reading' },
  renameDevice: { title: 'Rename the device in Settings' },
  entitiesCardReads: { title: 'Read the names on the entities card' },
  makePowerSensors: { title: 'Make power sensors that report fixed watts' },
  addDistributionCard: { title: 'Add a distribution card' },
  distributionShown: { title: 'Read the distribution bar' },
  addShortcutCard: { title: 'Add a shortcut card' },
  shortcutShows: { title: 'Read the shortcut card' },
  addAlertBadge: { title: 'Add an alert badge' },
  alertBadgeShows: { title: 'Read the alert badge' },
  setWindow: { title: 'Open or close a window' },
  backgroundFromComputer: { title: 'Set a photo from the computer as the view background' },
  backgroundShown: { title: 'Look for the background picture' },
  addHistoryGraph: { title: 'Add a history graph card' },
  historyCharts: { title: 'Read the charts of the history graph' },
  zoomInHistory: { title: 'Zoom into a chart in History' },
  chartsZoomedTogether: { title: 'Check the charts zoomed together' },
  stepThroughChart: { title: 'Step through a chart with the keyboard' },
  chartStepsAnnounced: { title: 'Check each step announced a point' },
  personAtHome: { title: 'Check the person is at home' },
  addMapCard: { title: 'Add a map card' },
  personOnMapCard: { title: 'Look for the person on the map card' },
  dashboardWithTileControls: { title: 'Make a dashboard with tiles and their controls' },
  dimFromTile: { title: 'Dim a light from its tile' },
  colorFromTile: { title: 'Pick a color on a light tile' },
  effectFromTile: { title: 'Pick a light effect on its tile' },
  lightEffect: { title: 'Read the effect a light runs' },
  openCoverFromTile: { title: 'Open a cover from its tile' },
  sourceFromTile: { title: 'Pick a source on a media player tile' },
  playerSource: { title: 'Read the source a player plays from' },
};
