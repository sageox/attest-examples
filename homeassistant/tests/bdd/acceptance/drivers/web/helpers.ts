import type { VerbContext } from '@sageox/attest';

import { capture, drag, goto, observe, paste, press, read, target, type, until, waitFor } from './home.js';
import { verbs as mqtt } from './mqtt.js';
import {
  ABSENT_AFTER_MS,
  appears,
  currentPath,
  entityIdFor,
  listed,
  type ListPage,
  made,
  type Made,
  MORE_INFO,
  need,
  openEntity,
  PROMPT,
  pasteYaml,
  performAction,
  remember,
  sameTag,
  SAVE_BUTTON,
  unique,
} from './scripts.js';

// Settings > Devices & services > Helpers: creating helpers (from Helpers and
// from Devices > Add device), their settings (rename, change, delete), and
// using them from their own dialogs.

const HELPER_LIST: ListPage = { path: '/config/helpers', picker: 'ha-config-helpers', noun: 'helper' };
const CREATE_DIALOG = 'dialog-helper-detail';
// A helper's settings live in its dialog's settings view.
const SETTINGS = 'entity-settings-helper-tab';
// Helpers that are integrations (groups, templates) are made in a config flow.
const FLOW = 'dialog-data-entry-flow';

/** The domain behind each kind of helper a person names. */
const DOMAINS: Readonly<Record<string, string>> = { toggle: 'input_boolean', number: 'input_number', dropdown: 'input_select', timer: 'timer', schedule: 'schedule' };
/** The name the Create helper list shows for each kind. */
const LISTED_AS: Readonly<Record<string, string>> = { toggle: 'Toggle', number: 'Number', dropdown: 'Dropdown', timer: 'Timer', schedule: 'Schedule' };

/**
 * A form field by the label it shows. Each field's native input sits in its
 * own shadow root, so the only handle a selector has is the field's position
 * among its siblings; this finds that position by label and returns a scope
 * that matches that one field on the whole page, or fails naming the labels
 * it saw.
 */
async function field(ctx: VerbContext, scope: string, label: string) {
  const found = await read<{ within: string | null; labels: string[] }>(
    ctx,
    `(ha) => {
      const scope = ha.deepAll(${JSON.stringify(scope)}).find(ha.visible) ?? ha.deepAll(${JSON.stringify(scope)})[0];
      if (!scope) return { within: null, labels: [] };
      const hosts = ha.deepAll('ha-input', scope).filter(ha.visible);
      const host = hosts.find((h) => (h.label ?? '') === ${JSON.stringify(label)});
      if (!host) return { within: null, labels: hosts.map((h) => h.label ?? '') };
      const nth = [...host.parentNode.children].filter((c) => c.tagName === host.tagName).indexOf(host) + 1;
      const parent = host.parentNode;
      const candidates = ['ha-input:nth-of-type(' + nth + ')'];
      if (parent instanceof Element) {
        candidates.push(parent.tagName.toLowerCase() + [...parent.classList].map((c) => '.' + c).join('') + ' > ha-input:nth-of-type(' + nth + ')');
      }
      // A selector-built form (a thermostat's) wraps each text field in its own
      // component, such as ha-selector-text: that component is a handle when
      // it is the only one of its kind on the page and holds just this field.
      const outer = host.getRootNode().host;
      if (outer && ha.deepAll(outer.tagName.toLowerCase()).filter(ha.visible).length === 1 && ha.deepAll('ha-input', outer).length === 1) {
        candidates.push(outer.tagName.toLowerCase());
      }
      return { within: candidates.find((css) => ha.deepAll(css).filter(ha.visible).length === 1) ?? null, labels: hosts.map((h) => h.label ?? '') };
    }`,
    `Find the "${label}" field`,
  );
  if (!found.within) throw new Error(`No single "${label}" field in ${scope}; fields shown: ${found.labels.join(', ') || 'none'}`);
  return target('input', { within: found.within });
}

async function fill(ctx: VerbContext, scope: string, label: string, value: string) {
  await type(ctx, await field(ctx, scope, label), value, `Enter ${label}: ${value}`);
}

/** The helper this scenario made, and its entity; its record's id is its domain. */
async function helperEntity(ctx: VerbContext, base: string): Promise<{ made: Made; entity: string }> {
  const found = made(ctx, 'helper', base);
  await goto(ctx, '/home', 'Open the Overview');
  return { made: found, entity: await entityIdFor(ctx, found.name, String(found.id)) };
}

/** Pick a kind of helper in the open Create helper list and wait for its form. */
async function chooseKind(ctx: VerbContext, kind: string) {
  const choice = target('ha-list-item', { text: LISTED_AS[kind], within: CREATE_DIALOG });
  // The list loads every helper integration's name first; on a busy host
  // that has taken over 10 s.
  await waitFor(ctx, choice, 'Wait for the kinds of helper', 30_000);
  await press(ctx, choice, `Choose ${LISTED_AS[kind]}`);
}

/**
 * Fill the open form and press Create. The helper is recorded under the name
 * the feature uses; its domain stands in for an id.
 */
async function createIn(ctx: VerbContext, kind: string, base: string, fillRest: () => Promise<void>): Promise<boolean> {
  const named = unique(base);
  const nameField = await waitForField(ctx, 'Name');
  await type(ctx, nameField, named, 'Name the helper');
  await fillRest();
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: CREATE_DIALOG }), 'Press Create');
  // The dialog closes once Home Assistant created the helper.
  const closed = await until<{ open: boolean }>(
    ctx,
    `(ha) => { const open = ha.deepAll('ha-button[slot="primaryAction"]', ha.deepAll(${JSON.stringify(CREATE_DIALOG)})[0] ?? document).some(ha.visible); return { done: !open, open }; }`,
    'Wait for Home Assistant to create the helper',
    10_000,
  );
  remember(ctx, 'helper', base, { name: named, id: DOMAINS[kind], previous: null });
  return closed.satisfied;
}

async function waitForField(ctx: VerbContext, label: string) {
  const ready = await until<{ ok: boolean }>(
    ctx,
    `(ha) => ({ done: ha.deepAll('ha-input', ha.deepAll(${JSON.stringify(CREATE_DIALOG)})[0] ?? document).some((h) => ha.visible(h) && h.label === ${JSON.stringify(label)}) })`,
    `Wait for the ${label} field`,
    10_000,
  );
  if (!ready.satisfied) throw new Error(`The helper form never showed its ${label} field`);
  return field(ctx, CREATE_DIALOG, label);
}

async function openCreate(ctx: VerbContext) {
  await goto(ctx, HELPER_LIST.path, 'Open Helpers');
  const create = target('ha-button[slot="fab"]', { text: 'Create helper', within: HELPER_LIST.picker });
  await waitFor(ctx, create, 'Wait for Helpers');
  await press(ctx, create, 'Press Create helper');
}

async function createToggle(ctx: VerbContext, base: string) {
  await openCreate(ctx);
  await chooseKind(ctx, 'toggle');
  return createIn(ctx, 'toggle', base, async () => undefined);
}

async function createNumber(ctx: VerbContext, base: string, min: string, max: string) {
  await openCreate(ctx);
  await chooseKind(ctx, 'number');
  return createIn(ctx, 'number', base, async () => {
    await fill(ctx, CREATE_DIALOG, 'Minimum value', min);
    await fill(ctx, CREATE_DIALOG, 'Maximum value', max);
    // An input box rather than a slider, so a value can be typed exactly.
    await press(ctx, target('ha-radio-option', { text: 'Input field', within: CREATE_DIALOG }), 'Choose an input field');
  });
}

/**
 * Open a helper's settings the way a person does: find it in the helper list,
 * open it, then its dialog's cog. (The dialog's own link with
 * `more-info-view=settings` is newer than the releases replayed here.)
 */
async function openSettings(ctx: VerbContext, name: string, label: string, entityId: string | null = null) {
  if (!(await listed(ctx, HELPER_LIST, name, 10_000))) throw new Error(`${label}: "${name}" is not in the helper list`);
  // A switch shown as a light is listed twice under one name; its entity id
  // (the row's second line) tells the rows apart.
  const row = target('div.mdc-data-table__row.clickable', { text: name, textIncludes: entityId ?? undefined, within: HELPER_LIST.picker });
  await press(ctx, row, `Open ${name}`);
  const cog = target('button[aria-label="Settings"]', { within: MORE_INFO });
  // On a busy instance the list can redraw under the press, which then opens
  // nothing; as a person would, press the row once more.
  if (!(await appears(ctx, cog, `Wait for the ${name} dialog`, 10_000))) {
    await press(ctx, row, `Open ${name} again: the first press opened nothing`);
  }
  await waitFor(ctx, cog, `Wait for the ${name} dialog`);
  await press(ctx, cog, 'Open its settings');
  // Storage helpers (toggle, number, schedule) show their own form here;
  // config-entry helpers (template, thermostat) the entity's settings.
  await waitFor(ctx, target('ha-button', { text: 'Update', within: MORE_INFO }), `${label}: wait for its settings`);
}

/** Press Update in the settings and wait until it has nothing left to save. */
async function update(ctx: VerbContext): Promise<boolean> {
  await press(ctx, target('ha-button', { text: 'Update', within: SETTINGS }), 'Press Update');
  const done = await until<{ dirty: boolean }>(
    ctx,
    `(ha) => {
      const tab = ha.deepAll(${JSON.stringify(SETTINGS)})[0];
      const button = tab ? ha.deepAll('ha-button', tab).find((b) => ha.text(b) === 'Update') : null;
      // The dialog closes, or its Update button goes back to disabled.
      return { done: !tab || !button || !ha.visible(button) || ha.disabled(button), dirty: !!button && !ha.disabled(button) };
    }`,
    'Wait for the settings to save',
    10_000,
  );
  return done.satisfied;
}

/** What HA reports for the one entity carrying `name`, over REST (read-only). */
async function reported(ctx: VerbContext, name: string, want: { gone?: boolean; state?: string }) {
  const seen = await observe<{ count: number; state: string | null }>(
    ctx,
    '/api/states',
    `(states) => {
      const found = states.filter((s) => s.attributes && s.attributes.friendly_name === ${JSON.stringify(name)});
      const want = ${JSON.stringify(want)};
      const state = found.length === 1 ? found[0].state : null;
      let done = false;
      if (want.gone) done = found.length === 0;
      else if (state !== null && want.state !== undefined) {
        const number = Number(want.state);
        done = want.state.trim() !== '' && !Number.isNaN(number) ? Number(state) === number : state.toLowerCase() === want.state.toLowerCase();
      }
      return { done, count: found.length, state };
    }`,
    `Read "${name}" in Home Assistant`,
  );
  return { matches: seen.satisfied, count: seen.data?.count ?? 0, state: seen.data?.state ?? null };
}

// --- The schedule's week calendar ----------------------------------------------
//
// A schedule is edited on a week grid: one lane per day, the whole day from
// top to bottom, scrolled to show about nine hours. Where a block sits on its
// lane is its time, so a block's start is read from its position: that is
// what a person sees, and it does not depend on the clock format.
const SCHEDULE_FORM = 'ha-schedule-form';
// Since 2026.10 the calendar takes HA's own hooks (`ha-fc-lane`, `ha-fc-block`);
// releases replayed for frontend#53392 draw FullCalendar 6's classic markup.
const BLOCK = '.ha-fc-block, .fc-timegrid-event:not(.fc-event-mirror)';
const DAY_CELL = 'div[role="cell"][data-date], td.fc-timegrid-col[data-date]';
const LANE = '.ha-fc-lane, td.fc-timegrid-col .fc-timegrid-col-frame';

/**
 * Where to grab the grid to draw a block on `weekday`, and the time (in
 * hours) a drag grabbed there starts from. A drag grabs a control at its
 * middle:
 * - since 2026.10 each day has a lane (`ha-fc-lane`) on top, grabbed on its
 *   noon line, which the calendar counts as the half hour before noon;
 * - in FullCalendar 6 (replayed releases) the time-slot rows lie over the
 *   day columns, so the grid is grabbed on a row: the 11:30 row's middle,
 *   which falls on the middle day of the week.
 */
async function grabPoint(ctx: VerbContext, weekday: number): Promise<{ css: string; at: number; ends: number }> {
  const layout = await read<{ lanes: boolean; date: string | null; middle: number | null }>(
    ctx,
    `(ha) => {
      const form = ha.deepAll(${JSON.stringify(SCHEDULE_FORM)}).find(ha.visible);
      const cells = form ? ha.deepAll(${JSON.stringify(DAY_CELL)}, form) : [];
      const dayOf = (c) => { const [y, m, d] = c.getAttribute('data-date').split('-').map(Number); return new Date(y, m - 1, d).getDay(); };
      const cell = cells.find((c) => dayOf(c) === ${weekday});
      return {
        lanes: !!form && ha.deepAll('.ha-fc-lane', form).length > 0,
        date: cell ? cell.getAttribute('data-date') : null,
        middle: cells.length === 7 ? dayOf(cells[3]) : null,
      };
    }`,
    'Find the day on the schedule',
  );
  if (!layout.date) throw new Error(`The schedule shows no day ${weekday}`);
  // `at`: where on the grid the grab lands; `ends`: the end of the half hour
  // it falls in, which is where a block drawn upward from it ends.
  if (layout.lanes) return { css: `div[role="cell"][data-date="${layout.date}"] .ha-fc-lane`, at: 12, ends: 12 };
  if (layout.middle !== weekday) throw new Error(`On this release the grid is grabbed in the middle of the week, day ${layout.middle}, not day ${weekday}`);
  return { css: 'td.fc-timegrid-slot-lane[data-time="11:30:00"]', at: 11.75, ends: 12 };
}

/** Pixels per hour on the grid, and each block's start and end in hours, by position. */
async function blocksShown(ctx: VerbContext): Promise<{ hourPx: number; blocks: { day: string; start: number; end: number; text: string }[] }> {
  return read<{ hourPx: number; blocks: { day: string; start: number; end: number; text: string }[] }>(
    ctx,
    `(ha) => {
      const form = ha.deepAll(${JSON.stringify(SCHEDULE_FORM)}).find(ha.visible);
      const lane = form ? ha.deepAll(${JSON.stringify(LANE)}, form).find(ha.visible) : null;
      if (!lane) return { hourPx: 0, blocks: [] };
      const hourPx = lane.getBoundingClientRect().height / 24;
      // Half-hour precision, the grid's own step; every lane starts level.
      const at = (y) => Math.round(((y - lane.getBoundingClientRect().top) / hourPx) * 2) / 2;
      const seen = new Set();
      const blocks = ha.deepAll(${JSON.stringify(BLOCK)}, form).filter(ha.visible).map((b) => {
        const box = b.getBoundingClientRect();
        const x = box.left + box.width / 2;
        const cell = ha.deepAll(${JSON.stringify(DAY_CELL)}, form).find((c) => { const r = c.getBoundingClientRect(); return x >= r.left && x < r.right; });
        const day = cell ? (() => { const [y, m, d] = cell.getAttribute('data-date').split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long' }); })() : '?';
        return { day, start: at(box.top), end: at(box.bottom), text: ha.text(b).split('\\n')[0] };
      // While a selection is still showing, it is drawn twice in place.
      }).filter((b) => { const k = b.day + b.start + '-' + b.end; if (seen.has(k)) return false; seen.add(k); return true; });
      return { hourPx, blocks };
    }`,
    'Read the blocks on the schedule',
  );
}

const hhmm = (hours: number) => `${String(Math.floor(hours)).padStart(2, '0')}:${hours % 1 ? '30' : '00'}`;
const hoursOf = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h + m / 60;
};

/** Create helper > a config-flow helper ("Template", "Generic thermostat"), then a menu choice if it has one. */
async function startFlow(ctx: VerbContext, helper: string, menuChoice: string | null) {
  await openCreate(ctx);
  const choice = target('ha-list-item', { text: helper, within: CREATE_DIALOG });
  await waitFor(ctx, choice, 'Wait for the kinds of helper', 30_000);
  await press(ctx, choice, `Choose ${helper}`);
  if (menuChoice) {
    const item = target('ha-list-item', { text: menuChoice, within: FLOW });
    await waitFor(ctx, item, `Wait for the kinds of ${helper.toLowerCase()}`);
    await press(ctx, item, `Choose ${menuChoice}`);
  }
  // Next when the flow has further steps (a thermostat's presets), else Submit.
  await waitFor(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Wait for the form');
}

/** Pick an option in one of the form's pickers, found by its label. */
async function pickIn(ctx: VerbContext, label: string, option: string, optionLine: string | null = null) {
  // A list picker's pressable face carries its label ("Device class"). An
  // entity picker's face only says "Select an entity", with the label above
  // it, so it is found by its place among the form's fields instead.
  const entityPicker = await entityPickerScope(ctx, label);
  const face = entityPicker
    ? target('ha-combo-box-item', { within: entityPicker })
    : target('ha-combo-box-item', { textIncludes: label, within: FLOW });
  await press(ctx, face, `Open ${label}`);
  const search = target('input', { within: 'ha-picker-combo-box' });
  await waitFor(ctx, search, `Wait for the ${label} list`);
  await type(ctx, search, option, `Search for "${option}"`);
  // An entity's option also names its kind ("Room temperature 1a2b Sensor");
  // the run-tagged name alone picks it.
  const choice = entityPicker
    ? target('ha-list-item-option', { textIncludes: option })
    : target('ha-list-item-option', { text: option, textIncludes: optionLine ?? undefined });
  await press(ctx, choice, `Pick ${option}`);
}

/** A unique scope for the flow's entity picker with this label, or null when there is none. */
async function entityPickerScope(ctx: VerbContext, label: string): Promise<string | null> {
  const found = await read<{ within: string | null }>(
    ctx,
    `(ha) => {
      const flow = ha.deepAll(${JSON.stringify(FLOW)})[0];
      const picker = flow ? ha.deepAll('ha-entity-picker', flow).find((p) => p.label === ${JSON.stringify(label)} && ha.visible(p)) : null;
      if (!picker) return { within: null };
      let field = picker;
      while (field && !(field.tagName === 'HA-SELECTOR' && field.parentNode instanceof Element)) {
        field = field.parentNode instanceof ShadowRoot ? field.parentNode.host : field.parentElement;
      }
      if (!field) return { within: null };
      const parent = field.parentNode;
      const nth = [...parent.children].filter((c) => c.tagName === field.tagName).indexOf(field) + 1;
      const part = parent.getAttribute('part');
      const css = parent.tagName.toLowerCase() + (part ? '[part="' + part + '"]' : '') + ' > ha-selector:nth-of-type(' + nth + ')';
      return { within: ha.deepAll(css).filter(ha.visible).length === 1 ? css : null };
    }`,
    `Find the "${label}" picker`,
  );
  return found.within;
}

/**
 * The flow's current step: its title ("Template sensor", "Temperature
 * presets") and its main button: Next when another step follows, Submit on
 * the last form, Finish once Home Assistant is done.
 */
const FLOW_STEP = `(ha) => {
  const flow = ha.deepAll(${JSON.stringify(FLOW)})[0];
  const title = flow ? ha.deepAll('[slot="headerTitle"], h2', flow).filter(ha.visible).map(ha.text)[0] ?? '' : '';
  const button = flow ? ha.deepAll('ha-button[slot="primaryAction"]', flow).filter(ha.visible).map(ha.text)[0] ?? '' : '';
  return { title, button };
}`;

/**
 * Submit the flow's form, and each further step it asks for (a thermostat's
 * presets), until Home Assistant says it is done; then Finish. A step counts
 * as new only once its title or its button changed, so one form is never
 * submitted twice.
 */
async function finishFlowSteps(ctx: VerbContext) {
  for (let step = 0; step < 3; step += 1) {
    const shown = await until<{ title: string; button: string }>(
      ctx,
      `(ha) => { const s = (${FLOW_STEP})(ha); return { ...s, done: s.button !== '' }; }`,
      'Read the step',
      10_000,
    );
    const { title = '', button = '' } = shown.data ?? {};
    if (button === 'Finish') break;
    if (button !== 'Next' && button !== 'Submit') throw new Error(`The step "${title}" has no Next or Submit, only "${button}"`);
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: button, within: FLOW }), `${button} on "${title}"`);
    const next = await until<{ title: string; button: string }>(
      ctx,
      `(ha) => { const s = (${FLOW_STEP})(ha); return { ...s, done: s.button === 'Finish' || (s.button !== '' && (s.title !== ${JSON.stringify(title)} || s.button !== ${JSON.stringify(button)})) }; }`,
      'Wait for the next step',
      15_000,
    );
    if (!next.satisfied) throw new Error(`The flow never moved on from "${title}"`);
  }
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Finish', within: FLOW }), 'Press Finish');
}

/** What Home Assistant reports for the entity of one domain carrying `name`, over REST. */
async function domainState(ctx: VerbContext, domain: string, name: string, want: { state?: string; gone?: boolean }) {
  const seen = await observe<{ count: number; state: string | null }>(
    ctx,
    '/api/states',
    `(states) => {
      const found = states.filter((s) => s.entity_id.startsWith(${JSON.stringify(`${domain}.`)}) && s.attributes.friendly_name === ${JSON.stringify(name)});
      const want = ${JSON.stringify(want)};
      const state = found.length === 1 ? found[0].state : null;
      return { done: want.gone ? found.length === 0 : state === want.state, count: found.length, state };
    }`,
    `Read the ${domain} "${name}" in Home Assistant`,
  );
  return { matches: seen.satisfied, count: seen.data?.count ?? 0, state: seen.data?.state ?? null };
}

export const verbs = {
  // --- Sensors combined and derived: a sum group and an integral. ---

  // Two template sensors with a fixed reading, device class Power, unit W
  // (Create helper > Template > Sensor, as haveTemperature does).
  async havePowerSensors(ctx: VerbContext, body?: { first?: string; firstWatts?: string; second?: string; secondWatts?: string }) {
    const { first, firstWatts, second, secondWatts } = need('havePowerSensors', body, 'first', 'firstWatts', 'second', 'secondWatts');
    const made: string[] = [];
    for (const [base, watts] of [[first, firstWatts], [second, secondWatts]] as [string, string][]) {
      const named = unique(base);
      await startFlow(ctx, 'Template', 'Sensor');
      await fill(ctx, FLOW, 'Name', named);
      await paste(ctx, target('.cm-content', { within: FLOW }), String(watts), `Write the reading ${watts}`);
      await pickIn(ctx, 'Device class', 'Power');
      await pickIn(ctx, 'Unit of measurement', 'W');
      await finishFlowSteps(ctx);
      remember(ctx, 'helper', base, { name: named, id: 'sensor', previous: null });
      made.push(named);
    }
    const seen = await observe(
      ctx,
      '/api/states',
      `(states) => { const want = ${JSON.stringify([[made[0], Number(firstWatts)], [made[1], Number(secondWatts)]])}; return { done: want.every(([n, w]) => states.some((s) => s.attributes.friendly_name === n && Number(s.state) === w && s.attributes.unit_of_measurement === 'W')) }; }`,
      'Wait for both sensors to report their watts',
    );
    return { created: seen.satisfied, sensors: made };
  },

  // The sensor group, summing the two sensors this scenario made.
  async createPowerGroup(ctx: VerbContext, body?: { helper?: string; first?: string; second?: string }) {
    const { helper, first, second } = need('createPowerGroup', body, 'helper', 'first', 'second');
    return verbs.haveSumGroup(ctx, { helper, first: made(ctx, 'helper', first as string).name, second: made(ctx, 'helper', second as string).name });
  },

  // Create helper > Integral sensor: the name, the input sensor, and the Max
  // sub-interval in seconds (integrate over time, not only on each change).
  async createIntegral(ctx: VerbContext, body?: { helper?: string; source?: string; seconds?: string }) {
    const { helper, source, seconds } = need('createIntegral', body, 'helper', 'source', 'seconds');
    const named = unique(helper as string);
    const input = made(ctx, 'helper', source as string).name;
    await startFlow(ctx, 'Integral sensor', null);
    await fill(ctx, FLOW, 'Name', named);
    await pickIn(ctx, 'Input sensor', input);
    await type(ctx, target('input', { within: 'ha-input[name="seconds"]' }), String(seconds), `Integrate at least every ${seconds} seconds`);
    // A duration field takes its value when the field loses focus.
    await press(ctx, target('input', { within: 'ha-input[name="minutes"]' }), 'Move on from the seconds');
    await finishFlowSteps(ctx);
    remember(ctx, 'helper', helper as string, { name: named, id: 'sensor', previous: null });
    return { created: true };
  },

  // The group's state against its two members', read in one REST response.
  async powerSum(ctx: VerbContext, body?: { helper?: string; first?: string; second?: string }) {
    const { helper, first, second } = need('powerSum', body, 'helper', 'first', 'second');
    const [group, a, b] = [helper, first, second].map((base) => made(ctx, 'helper', base as string).name);
    const seen = await observe<{ group: number | null; sum: number | null }>(
      ctx,
      '/api/states',
      `(states) => {
        const value = (n) => { const s = states.find((x) => x.attributes.friendly_name === n); return s && s.state !== '' && !isNaN(Number(s.state)) ? Number(s.state) : null; };
        const group = value(${JSON.stringify(group)}); const a = value(${JSON.stringify(a)}); const b = value(${JSON.stringify(b)});
        const sum = a !== null && b !== null ? a + b : null;
        return { done: group !== null && sum !== null && Math.abs(group - sum) < 1e-9, group, sum };
      }`,
      `Read "${group}" beside its members`,
    );
    return { matches: seen.satisfied, group: seen.data?.group ?? null, sum: seen.data?.sum ?? null };
  },

  // The integral read over REST until it has risen twice. The projection is
  // made once per watch and keeps the readings it saw between polls.
  async keepsGrowing(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('keepsGrowing', body, 'helper');
    const name = made(ctx, 'helper', helper as string).name;
    const seen = await observe<{ readings: number[] }>(
      ctx,
      '/api/states',
      `(() => { const readings = []; return (states) => {
        const s = states.find((x) => x.attributes.friendly_name === ${JSON.stringify(name)});
        const v = s && !isNaN(Number(s.state)) && s.state !== '' ? Number(s.state) : null;
        if (v !== null && (readings.length === 0 || v !== readings[readings.length - 1])) readings.push(v);
        const rising = readings.length >= 3 && readings.every((r, i) => i === 0 || r > readings[i - 1]);
        return { done: rising, readings: readings.slice() };
      }; })()`,
      `Watch "${name}" grow`,
      // Max sub-interval 5 s: three readings take about 15 s; 45 s for a busy host.
      45_000,
    );
    return { grew: seen.satisfied, readings: seen.data?.readings ?? [] };
  },

  // --- A switch on a device of its own, shown as a light. ---

  // An MQTT plug announces one switch and suggests its room (MQTT discovery's
  // suggested_area), a fresh area named after the step's room plus a run tag:
  // Home Assistant creates it and puts the plug there. Not retained.
  async haveDeviceSwitchInRoom(ctx: VerbContext, body?: { room?: string }) {
    const { room } = need('haveDeviceSwitchInRoom', body, 'room');
    const area = unique(room as string);
    const device = unique('Desk plug');
    const node = device.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const config = { name: 'Lamp', unique_id: `${node}_lamp`, command_topic: `${node}/lamp/set`, state_topic: `${node}/lamp/state`, device: { identifiers: [node], name: device, suggested_area: area } };
    await mqtt.publish(ctx, { topic: `homeassistant/switch/${node}/lamp/config`, payload: JSON.stringify(config) });
    const entity = `${device} Lamp`;
    const seen = await observe<{ id: string | null }>(ctx, '/api/states', `(states) => { const s = states.find((x) => x.entity_id.startsWith('switch.') && x.attributes.friendly_name === ${JSON.stringify(entity)}); return { done: !!s, id: s ? s.entity_id : null }; }`, `Wait for ${entity} to appear`, 15_000);
    const entityId = seen.data?.id ?? '';
    await goto(ctx, '/config/entities', 'Open Entities');
    const where = await until<{ area: string | null }>(ctx, `() => { const hass = document.querySelector('home-assistant').hass; const e = hass.entities[${JSON.stringify(entityId)}]; const d = e && e.device_id ? hass.devices[e.device_id] : null; const id = (e && e.area_id) || (d && d.area_id); return { done: !!id, area: id && hass.areas[id] ? hass.areas[id].name : null }; }`, `Read the room of ${entity}`, 10_000);
    ctx.state.set('thatSwitch', { device, entity, entityId, room: area, stepRoom: room as string });
    return { inRoom: where.data?.area === area, entityId, area: where.data?.area ?? null };
  },

  // The switch's settings > Show as > Light > Update, then agree: Home
  // Assistant adds a light of the same name that drives the switch.
  async showThatSwitchAsLight(ctx: VerbContext) {
    const that = ctx.state.get('thatSwitch') as { entity: string; entityId: string } | undefined;
    if (!that) throw new Error('No switch was made in this scenario: an earlier step must announce one');
    await goto(ctx, `/config/entities?more-info-entity-id=${that.entityId}&more-info-view=settings`, `Open the settings of ${that.entity}`);
    await waitFor(ctx, target('ha-button', { text: 'Update', within: MORE_INFO }), 'Wait for its settings');
    await press(ctx, target('ha-select', { textIncludes: 'Show as', within: MORE_INFO }), 'Open Show as');
    await press(ctx, target('ha-dropdown-item', { text: 'Light', within: 'entity-registry-settings-editor' }), 'Choose Light');
    await press(ctx, target('ha-button', { text: 'Update', within: MORE_INFO }), 'Press Update');
    const ok = target('ha-button[slot="primaryAction"]', { within: PROMPT });
    if (await appears(ctx, ok, 'See whether Home Assistant asks first', 5_000)) await press(ctx, ok, 'Agree to add the light');
    const light = await observe<{ id: string | null }>(ctx, '/api/states', `(states) => { const s = states.find((x) => x.entity_id.startsWith('light.') && x.attributes.friendly_name === ${JSON.stringify(that.entity)}); return { done: !!s, id: s ? s.entity_id : null }; }`, 'Wait for the light', 15_000);
    ctx.state.set('thatLight', light.data?.id ?? '');
    return { created: light.satisfied, light: light.data?.id ?? null };
  },

  // The light's room in Home Assistant's registry (its own, else its
  // device's) and in the entities list's Area column: the switch's room.
  async lightInRoom(ctx: VerbContext, body?: { room?: string }) {
    need('lightInRoom', body, 'room');
    const that = ctx.state.get('thatSwitch') as { device: string; room: string } | undefined;
    const lightId = String(ctx.state.get('thatLight') ?? '');
    if (!that || !lightId) throw new Error('No light was made from a switch in this scenario');
    await goto(ctx, `/config/entities?search=${encodeURIComponent(that.device)}`, `Search Entities for ${that.device}`);
    const seen = await until<{ registry: string | null; listed: string | null }>(
      ctx,
      `(ha) => {
        const hass = document.querySelector('home-assistant').hass;
        const e = hass.entities[${JSON.stringify(lightId)}];
        const d = e && e.device_id ? hass.devices[e.device_id] : null;
        const id = (e && e.area_id) || (d && d.area_id);
        const registry = id && hass.areas[id] ? hass.areas[id].name : null;
        // The list shows no entity IDs: the light is the row the "Change
        // device type of a switch" integration provides.
        const page = ha.deepAll('ha-config-entities')[0];
        const headers = page ? ha.deepAll('.mdc-data-table__header-cell', page).map((h) => ha.text(h)) : [];
        const cellsOf = (r) => [...r.querySelectorAll('.mdc-data-table__cell')];
        const row = page ? ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).find((r) => { const c = cellsOf(r)[headers.indexOf('Integration')]; return !!c && ha.text(c) === 'Change device type of a switch'; }) : null;
        const cells = row ? cellsOf(row) : [];
        const listed = cells.length && headers.indexOf('Area') >= 0 ? ha.text(cells[headers.indexOf('Area')]) : null;
        return { done: registry === ${JSON.stringify(that.room)} && listed === ${JSON.stringify(that.room)}, registry, listed };
      }`,
      'Read the room of the light',
      15_000,
    );
    await capture(ctx, 'The light in the entities list');
    return { inRoom: seen.satisfied, registry: seen.data?.registry ?? null, listed: seen.data?.listed ?? null, room: that.room };
  },

  // --- Creating helpers. ---

  async createToggle(ctx: VerbContext, body?: { helper?: string; from?: string }) {
    const { helper, from } = need('createToggle', body, 'helper');
    if (from === 'Add device') {
      // Settings > Devices > Add device searches brands, integrations and
      // helpers alike; picking a helper opens its Create form on Helpers.
      await goto(ctx, '/config/devices/dashboard', 'Open Devices');
      const add = target('ha-button[slot="fab"]', { text: 'Add device', within: 'ha-config-devices-dashboard' });
      await waitFor(ctx, add, 'Wait for Devices');
      await press(ctx, add, 'Press Add device');
      const search = target('input', { within: 'dialog-add-integration' });
      await waitFor(ctx, search, 'Wait for the list of what can be added');
      // Add device lists a toggle under its integration name, "Input boolean
      // (Helper)"; a search for "Toggle" finds nothing there on 2026.11.
      await type(ctx, search, 'Input boolean', 'Search for "Input boolean"');
      await press(ctx, target('ha-integration-list-item', { textIncludes: 'Input boolean', within: 'dialog-add-integration' }), 'Choose Input boolean (Helper)');
      return { created: await createIn(ctx, 'toggle', helper as string, async () => undefined) };
    }
    return { created: await createToggle(ctx, helper as string) };
  },

  async createNumber(ctx: VerbContext, body?: { helper?: string; min?: string; max?: string }) {
    const { helper, min, max } = need('createNumber', body, 'helper', 'min', 'max');
    return { created: await createNumber(ctx, helper as string, min as string, max as string) };
  },

  async createDropdown(ctx: VerbContext, body?: { helper?: string; first?: string; second?: string; third?: string }) {
    const { helper, first, second, third } = need('createDropdown', body, 'helper', 'first', 'second', 'third');
    await openCreate(ctx);
    await chooseKind(ctx, 'dropdown');
    const created = await createIn(ctx, 'dropdown', helper as string, async () => {
      for (const option of [first, second, third] as string[]) {
        await type(ctx, target('input', { within: 'ha-input#option_input' }), option, `Type the option "${option}"`);
        await press(ctx, target('ha-button', { text: 'Add', within: 'ha-input_select-form' }), `Add "${option}"`);
        await waitFor(ctx, target('ha-list-item.option', { textIncludes: option, within: 'ha-input_select-form' }), `Wait for "${option}" in the options`);
      }
    });
    return { created };
  },

  // Setup: a toggle, switched on when the step says so.
  async haveToggle(ctx: VerbContext, body?: { helper?: string; on?: string }) {
    const { helper } = need('haveToggle', body, 'helper');
    const created = await createToggle(ctx, helper as string);
    const on = body?.on === 'yes' ? (await verbs.turnOn(ctx, { helper })).on : null;
    return { created, on };
  },

  async haveNumber(ctx: VerbContext, body?: { helper?: string; min?: string; max?: string }) {
    const { helper, min, max } = need('haveNumber', body, 'helper', 'min', 'max');
    return { created: await createNumber(ctx, helper as string, min as string, max as string) };
  },

  // Helpers > Create helper > Group > Sensor group: a config flow (name,
  // members, how to combine them), then Finish.
  async haveSumGroup(ctx: VerbContext, body?: { helper?: string; first?: string; second?: string }) {
    const { helper, first, second } = need('haveSumGroup', body, 'helper', 'first', 'second');
    const named = unique(helper as string);
    await openCreate(ctx);
    const choice = target('ha-list-item', { text: 'Group', within: CREATE_DIALOG });
    await waitFor(ctx, choice, 'Wait for the kinds of helper');
    await press(ctx, choice, 'Choose Group');
    const sensorGroup = target('ha-list-item', { text: 'Sensor group', within: FLOW });
    await waitFor(ctx, sensorGroup, 'Wait for the kinds of group');
    await press(ctx, sensorGroup, 'Choose Sensor group');
    await waitFor(ctx, target('ha-select', { within: FLOW }), 'Wait for the group form');
    await fill(ctx, FLOW, 'Name', named);
    for (const [index, member] of ([first, second] as string[]).entries()) {
      // The first member goes in the empty picker; each further one through
      // the "Add entity" button that appears below the members chosen so far.
      const add = index === 0
        ? target('ha-combo-box-item', { textIncludes: 'Select an entity', within: FLOW })
        : target('ha-button', { text: 'Add entity', within: FLOW });
      await press(ctx, add, 'Add a member');
      const search = target('input', { within: 'ha-picker-combo-box' });
      await waitFor(ctx, search, 'Wait for the entity search');
      await type(ctx, search, member, `Search for "${member}"`);
      await press(ctx, target('ha-list-item-option', { text: member, textIncludes: `${member} Sensor` }), `Pick ${member}`);
      await waitFor(ctx, target('ha-combo-box-item', { textIncludes: member, within: FLOW }), `Wait for ${member} among the members`);
    }
    await press(ctx, target('ha-select', { within: FLOW }), 'Open how to combine them');
    await press(ctx, target('ha-dropdown-item', { text: 'Sum', within: FLOW }), 'Choose Sum');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Submit', within: FLOW }), 'Press Submit');
    const finish = target('ha-button[slot="primaryAction"]', { text: 'Finish', within: FLOW });
    await waitFor(ctx, finish, 'Wait for Home Assistant to create the group');
    await press(ctx, finish, 'Press Finish');
    remember(ctx, 'helper', helper as string, { name: named, id: 'sensor', previous: null });
    return { created: true };
  },

  // --- A template sensor and its live preview. ---

  // Helpers > Create helper > Template > Sensor, named; the form
  // stays open for the template.
  async startTemplateSensor(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('startTemplateSensor', body, 'helper');
    const named = unique(helper as string);
    await openCreate(ctx);
    const choice = target('ha-list-item', { text: 'Template', within: CREATE_DIALOG });
    await waitFor(ctx, choice, 'Wait for the kinds of helper');
    await press(ctx, choice, 'Choose Template');
    const sensor = target('ha-list-item', { text: 'Sensor', within: FLOW });
    await waitFor(ctx, sensor, 'Wait for the kinds of template');
    await press(ctx, sensor, 'Choose Sensor');
    await waitFor(ctx, target('.cm-content', { within: FLOW }), 'Wait for the template form');
    await fill(ctx, FLOW, 'Name', named);
    ctx.state.set('templateDraft', { base: helper as string, name: named });
    return { started: true };
  },

  async writeCountTemplate(ctx: VerbContext) {
    await paste(ctx, target('.cm-content', { within: FLOW }), "{{ states.light | selectattr('state', 'eq', 'on') | list | count }}", 'Write the template');
    return { written: true };
  },

  // The preview against the number of lights on, read in the same instant:
  // other scenarios share these lights, so the two are compared together.
  async previewMatches(ctx: VerbContext, body?: { light?: string; off?: string }) {
    const before = ctx.state.get('templatePreview');
    const seen = await until<{ preview: string; count: number; formOpen: boolean; lightOff: boolean }>(
      ctx,
      `(ha) => {
        const hass = document.querySelector('home-assistant')?.hass;
        const lights = hass?.states ? Object.values(hass.states).filter((s) => s.entity_id.startsWith('light.')) : [];
        const count = lights.filter((s) => s.state === 'on').length;
        const flow = ha.deepAll(${JSON.stringify(FLOW)})[0];
        const value = flow ? ha.deepAll('entity-preview-row', flow).map((row) => ha.deepAll('div.value', row)[0]).find(Boolean) : null;
        const preview = value ? ha.text(value) : '';
        const formOpen = !!flow && ha.deepAll('.cm-content', flow).some(ha.visible);
        const watched = ${JSON.stringify(body?.light ?? null)};
        const light = watched ? lights.find((s) => s.attributes.friendly_name === watched) : null;
        const lightOff = !watched || (!!light && light.state === 'off');
        const changed = ${JSON.stringify(body?.off === 'yes')} ? preview !== ${JSON.stringify(typeof before === 'string' ? before : '')} : true;
        return { done: preview !== '' && Number(preview) === count && lightOff && changed, preview, count, formOpen, lightOff };
      }`,
      'Read the preview beside the lights on now',
      15_000,
    );
    if (seen.data?.preview) ctx.state.set('templatePreview', seen.data.preview);
    return {
      matches: seen.satisfied,
      preview: seen.data?.preview ?? '',
      lightsOn: seen.data?.count ?? -1,
      formOpen: seen.data?.formOpen === true,
      changedFrom: typeof before === 'string' ? before : null,
    };
  },

  async finishFlow(ctx: VerbContext) {
    const draft = ctx.state.get('templateDraft') as { base: string; name: string } | undefined;
    if (!draft) throw new Error('No template helper being made: an earlier step must start one');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Submit', within: FLOW }), 'Press Submit');
    const finish = target('ha-button[slot="primaryAction"]', { text: 'Finish', within: FLOW });
    await waitFor(ctx, finish, 'Wait for Home Assistant to create the helper');
    await press(ctx, finish, 'Press Finish');
    remember(ctx, 'helper', draft.base, { name: draft.name, id: 'sensor', previous: null });
    return { created: true };
  },

  // The helper's reported value against the lights on, over REST in one read.
  async countsLightsOn(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('countsLightsOn', body, 'helper');
    const name = made(ctx, 'helper', helper as string).name;
    const seen = await observe<{ value: string | null; count: number }>(
      ctx,
      '/api/states',
      `(states) => {
        const sensor = states.find((s) => s.attributes && s.attributes.friendly_name === ${JSON.stringify(name)});
        const count = states.filter((s) => s.entity_id.startsWith('light.') && s.state === 'on').length;
        return { done: !!sensor && Number(sensor.state) === count, value: sensor ? sensor.state : null, count };
      }`,
      `Read "${name}" beside the lights on`,
    );
    return { matches: seen.satisfied, value: seen.data?.value ?? null, lightsOn: seen.data?.count ?? -1 };
  },

  // --- A timer and a schedule. ---

  async createTimer(ctx: VerbContext, body?: { helper?: string; seconds?: string }) {
    const { helper, seconds } = need('createTimer', body, 'helper', 'seconds');
    await openCreate(ctx);
    await chooseKind(ctx, 'timer');
    const created = await createIn(ctx, 'timer', helper as string, async () => {
      await type(ctx, target('input', { within: 'ha-input[name="seconds"]' }), String(seconds), `Set the duration to ${seconds} seconds`);
      // The duration is taken when the field loses focus.
      await press(ctx, target('input', { within: 'ha-input[name="minutes"]' }), 'Move on from the seconds');
    });
    return { created };
  },

  // An automation that turns the light on when the timer finishes, written in
  // YAML. Its trigger names this run's timer only, so no other scenario can
  // set it off.
  async automationForTimer(ctx: VerbContext, body?: { automation?: string; light?: string; helper?: string }) {
    const { automation, light, helper } = need('automationForTimer', body, 'automation', 'light', 'helper');
    const { entity: timer } = await helperEntity(ctx, helper as string);
    const lightId = await entityIdFor(ctx, light as string, 'light');
    const named = unique(automation as string);
    await goto(ctx, '/config/automation/edit/new', 'Open a new automation');
    await waitFor(ctx, target('ha-button', { text: 'Add trigger', within: 'ha-automation-editor' }), 'Wait for the automation editor');
    await press(ctx, target('ha-dropdown[slot="toolbar-icon"] > ha-icon-button[aria-haspopup="menu"]', { within: 'ha-automation-editor' }), 'Open the editor menu');
    await press(ctx, target('ha-dropdown-item[value="toggle_yaml_mode"]'), 'Choose Edit in YAML');
    await waitFor(ctx, target('.cm-content', { within: 'ha-code-editor' }), 'Wait for the YAML editor');
    await pasteYaml(
      ctx,
      [
        `alias: "${named}"`,
        'description: ""',
        'triggers:',
        '  - trigger: event',
        '    event_type: timer.finished',
        '    event_data:',
        `      entity_id: ${timer}`,
        'conditions: []',
        'actions:',
        '  - action: light.turn_on',
        '    target:',
        `      entity_id: ${lightId}`,
        'mode: single',
      ],
      'Paste the automation YAML',
    );
    await press(ctx, target(SAVE_BUTTON, { within: 'ha-automation-editor' }), 'Press Save');
    const saved = await until<{ path: string }>(
      ctx,
      `() => ({ done: /\\/config\\/automation\\/edit\\/\\d+$/.test(location.pathname), path: location.pathname })`,
      'Wait for the save',
      10_000,
    );
    ctx.state.set('timerAutomation', named);
    return { saved: saved.satisfied };
  },

  async startTimer(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('startTimer', body, 'helper');
    const { made: found, entity } = await helperEntity(ctx, helper as string);
    const start = target('ha-button', { text: 'Start', within: MORE_INFO });
    await openEntity(ctx, entity, start, `Open ${found.name}`);
    await press(ctx, start, `Start ${found.name}`);
    // Running, it offers Pause instead.
    return { started: await appears(ctx, target('ha-button', { text: 'Pause', within: MORE_INFO }), 'Wait for the timer to run', 5_000) };
  },

  // After the timer runs out: the timer is idle again, the automation it
  // starts has run, and the light is on. Read the way HA reports them.
  async afterTimer(ctx: VerbContext, body?: { helper?: string; light?: string }) {
    const { helper, light } = need('afterTimer', body, 'helper', 'light');
    const timer = made(ctx, 'helper', helper as string).name;
    const automation = ctx.state.get('timerAutomation');
    if (typeof automation !== 'string') throw new Error('No automation for the timer: an earlier step must create it');
    const seen = await observe<{ timer: string | null; ran: boolean; light: string | null }>(
      ctx,
      '/api/states',
      `(states) => {
        const named = (name) => states.find((s) => s.attributes && s.attributes.friendly_name === name);
        const t = named(${JSON.stringify(timer)});
        const a = named(${JSON.stringify(automation)});
        const l = states.find((s) => s.entity_id.startsWith('light.') && s.attributes.friendly_name === ${JSON.stringify(light)});
        const ran = !!a && !!a.attributes.last_triggered;
        return { done: !!t && t.state === 'idle' && ran && !!l && l.state === 'on', timer: t ? t.state : null, ran, light: l ? l.state : null };
      }`,
      `Wait for ${timer} to finish and ${light} to come on`,
      // The timer runs 10 s; HA counts it down and fires within a second of zero.
      30_000,
    );
    return { finished: seen.data?.timer === 'idle', automationRan: seen.data?.ran === true, lightOn: seen.data?.light === 'on', matches: seen.satisfied };
  },

  // Helpers > Create helper > Schedule: name it, then drag up the day's part
  // of the grid to the start time, which draws a block ending where the drag
  // grabbed (see grabPoint).
  async createSchedule(ctx: VerbContext, body?: { helper?: string; day?: string; from?: string; to?: string }) {
    const { helper, day, from, to } = need('createSchedule', body, 'helper', 'day', 'from', 'to');
    const weekday = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].indexOf(String(day).toLowerCase());
    if (weekday < 0) throw new Error(`Unknown day "${day}"`);
    await openCreate(ctx);
    await chooseKind(ctx, 'schedule');
    let shown: Awaited<ReturnType<typeof blocksShown>> = { hourPx: 0, blocks: [] };
    const created = await createIn(ctx, 'schedule', helper as string, async () => {
      const grab = await grabPoint(ctx, weekday);
      if (grab.ends !== hoursOf(to as string)) throw new Error(`A block drawn here ends at ${hhmm(grab.ends)}, not ${to}`);
      const { hourPx } = await blocksShown(ctx);
      // Let go a pixel inside the first half hour, so the block starts at its start.
      const dy = (hoursOf(from as string) - grab.at) * hourPx + 1;
      await drag(ctx, target(grab.css, { within: SCHEDULE_FORM }), { dx: 0, dy }, `Draw a block on ${day} from ${from} to ${to}`);
      shown = await blocksShown(ctx);
    });
    const block = shown.blocks[0];
    // "Moves that block" names no schedule: it is this one.
    ctx.state.set('lastSchedule', helper as string);
    return { created, drawn: block ? `${block.day} ${hhmm(block.start)}-${hhmm(block.end)}` : 'none' };
  },

  // In the schedule's settings, drag its block up or down the lane until it
  // starts at the given time.
  async moveBlock(ctx: VerbContext, body?: { to?: string }) {
    const { to } = need('moveBlock', body, 'to');
    const helper = ctx.state.get('lastSchedule');
    if (typeof helper !== 'string') throw new Error('No schedule made yet: an earlier step must create one');
    const found = made(ctx, 'helper', helper as string);
    await openSettings(ctx, found.name, `Open the settings of ${found.name}`);
    await waitFor(ctx, target(BLOCK, { within: SCHEDULE_FORM }), 'Wait for the block');
    const before = await blocksShown(ctx);
    if (before.blocks.length !== 1) throw new Error(`Expected one block on the schedule, found ${before.blocks.length}`);
    const dy = (hoursOf(to as string) - before.blocks[0].start) * before.hourPx;
    await drag(ctx, target(BLOCK, { within: SCHEDULE_FORM }), { dx: 0, dy }, `Drag the block to start at ${to}`);
    const after = await blocksShown(ctx);
    return { moved: after.blocks.length === 1 && after.blocks[0].start === hoursOf(to as string), now: after.blocks.map((b) => `${b.day} ${hhmm(b.start)}-${hhmm(b.end)}`).join(', ') };
  },

  // frontend#53392: after a block was dragged, Update stayed greyed out, so
  // the change could not be saved. Reads whether Update can be pressed, then
  // presses it.
  async saveSchedule(ctx: VerbContext) {
    const { enabled } = await read<{ enabled: boolean }>(
      ctx,
      `(ha) => {
        const tab = ha.deepAll(${JSON.stringify(SETTINGS)})[0];
        const button = tab ? ha.deepAll('ha-button', tab).find((b) => ha.text(b) === 'Update' && ha.visible(b)) : null;
        return { enabled: !!button && !ha.disabled(button) };
      }`,
      'See whether Update can be pressed',
    );
    return { updateEnabled: enabled, saved: enabled ? await update(ctx) : false };
  },

  // Opens the schedule's settings afresh (a new page load) and reads where
  // its block starts.
  async blockStart(ctx: VerbContext, body?: { helper?: string; at?: string }) {
    const { helper, at } = need('blockStart', body, 'helper', 'at');
    const found = made(ctx, 'helper', helper as string);
    await openSettings(ctx, found.name, `Reopen the settings of ${found.name}`);
    await waitFor(ctx, target(BLOCK, { within: SCHEDULE_FORM }), 'Wait for the block');
    const { blocks } = await blocksShown(ctx);
    return { blocks: blocks.map((b) => `${b.day} ${hhmm(b.start)}-${hhmm(b.end)} (${b.text})`).join(', '), startsThere: blocks.length === 1 && blocks[0].start === hoursOf(at as string) };
  },

  // --- Things acting like a device: a switch as a light, a thermostat. ---
  //
  // Every device here is the scenario's own: template switches and a template
  // temperature sensor. The demo's switches are shared with other features,
  // and showing one as a light hides it while a thermostat keeps switching
  // the other.

  // Create helper > Template > Switch: with no templates it simply remembers
  // what it was told (on or off).
  async haveSwitch(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('haveSwitch', body, 'helper');
    const named = unique(helper as string);
    await startFlow(ctx, 'Template', 'Switch');
    await fill(ctx, FLOW, 'Name', named);
    await finishFlowSteps(ctx);
    remember(ctx, 'helper', helper as string, { name: named, id: 'switch', previous: null });
    return { created: true };
  },

  // Create helper > Template > Sensor: a temperature that always reads the given value.
  async haveTemperature(ctx: VerbContext, body?: { helper?: string; value?: string }) {
    const { helper, value } = need('haveTemperature', body, 'helper', 'value');
    const named = unique(helper as string);
    await startFlow(ctx, 'Template', 'Sensor');
    await fill(ctx, FLOW, 'Name', named);
    await paste(ctx, target('.cm-content', { within: FLOW }), String(value), 'Write the reading');
    await pickIn(ctx, 'Device class', 'Temperature');
    await pickIn(ctx, 'Unit of measurement', '°C');
    await finishFlowSteps(ctx);
    remember(ctx, 'helper', helper as string, { name: named, id: 'sensor', previous: null });
    return { created: true };
  },

  // The switch's settings > Show as > Light, then Update: Home Assistant adds
  // a light of the same name that drives the switch, and hides the switch.
  async showAsLight(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('showAsLight', body, 'helper');
    const found = made(ctx, 'helper', helper as string);
    await openSettings(ctx, found.name, `Open the settings of ${found.name}`);
    await press(ctx, target('ha-select', { textIncludes: 'Show as', within: MORE_INFO }), 'Open Show as');
    await press(ctx, target('ha-dropdown-item', { text: 'Light', within: 'entity-registry-settings-editor' }), 'Choose Light');
    await press(ctx, target('ha-button', { text: 'Update', within: MORE_INFO }), 'Press Update');
    // 2026.11.0 asks first ("This switch will be hidden and a new light will
    // be added"); a release that does not ask simply goes on.
    const ok = target('ha-button[slot="primaryAction"]', { within: PROMPT });
    const asked = await appears(ctx, ok, 'See whether Home Assistant asks first', 5_000);
    if (asked) await press(ctx, ok, 'Agree to add the light');
    // The light mirrors the switch, and a template switch nobody has turned
    // on or off reads unknown, which the light shows as off.
    const light = await domainState(ctx, 'light', found.name, { state: 'off' });
    remember(ctx, 'helper', `${helper} light`, { name: found.name, id: 'light', previous: null });
    return { asked, lightAdded: light.count === 1 };
  },

  // The helper list's rows for the name: the new light, and the switch it drives.
  async lightListed(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('lightListed', body, 'helper');
    const name = made(ctx, 'helper', helper as string).name;
    const shown = await listed(ctx, HELPER_LIST, name, 10_000);
    const { rows } = await read<{ rows: string[] }>(
      ctx,
      `(ha) => ({ rows: ha.deepAll('div.mdc-data-table__row.clickable', ha.deepAll(${JSON.stringify(HELPER_LIST.picker)})[0] ?? document)
        .filter(ha.visible).map((r) => ha.text(r).replace(/\\s+/g, ' ')).filter((t) => t.includes(${JSON.stringify(name)})) })`,
      'Read the rows for that name',
    );
    return { listed: shown && rows.some((r) => r.includes('light.')), rows: rows.join(' | ') };
  },

  // The light's own dialog: its on/off control.
  async switchLight(ctx: VerbContext, body?: { helper?: string; on?: string }) {
    const { helper, on } = need('switchLight', body, 'helper', 'on');
    const name = made(ctx, 'helper', helper as string).name;
    const wanted = on === 'on' ? 'On' : 'Off';
    await goto(ctx, '/home', 'Open the Overview');
    const entity = await entityIdFor(ctx, name, 'light');
    const stateLine = (text?: string) => target('p.state', { text, within: 'ha-more-info-state-header' });
    await openEntity(ctx, entity, stateLine(), `Open the light ${name}`);
    if (!(await appears(ctx, stateLine(wanted), `See whether it is ${wanted}`, 1_000))) {
      await press(ctx, target('ha-control-switch', { within: MORE_INFO }), `Turn ${name} ${on}`);
    }
    return { done: await appears(ctx, stateLine(wanted), `Wait for ${name} to show ${wanted}`, 10_000) };
  },

  async switchIs(ctx: VerbContext, body?: { helper?: string; state?: string }) {
    const { helper, state } = need('switchIs', body, 'helper', 'state');
    const seen = await domainState(ctx, 'switch', made(ctx, 'helper', helper as string).name, { state: state as string });
    return { found: seen.count === 1, matches: seen.matches, actual: seen.state };
  },

  // Create helper > Generic thermostat: its name, the temperature sensor it
  // watches, and the switch it turns on to heat.
  async createThermostat(ctx: VerbContext, body?: { helper?: string; heater?: string; sensor?: string }) {
    const { helper, heater, sensor } = need('createThermostat', body, 'helper', 'heater', 'sensor');
    const named = unique(helper as string);
    await startFlow(ctx, 'Generic thermostat', null);
    await fill(ctx, FLOW, 'Name', named);
    await pickIn(ctx, 'Temperature sensor', made(ctx, 'helper', sensor as string).name);
    await pickIn(ctx, 'Actuator switch', made(ctx, 'helper', heater as string).name);
    await finishFlowSteps(ctx);
    remember(ctx, 'helper', helper as string, { name: named, id: 'climate', previous: null });
    const made_ = await domainState(ctx, 'climate', named, { state: 'off' });
    return { created: made_.count === 1 };
  },

  // Heat to an exact target through Settings > Tools > Actions: the
  // thermostat's dialog steps by 0.1 degree from its 7 degree minimum, and
  // its round dial cannot be aimed at an exact value by the harness yet.
  async heatTo(ctx: VerbContext, body?: { helper?: string; temperature?: string }) {
    const { helper, temperature } = need('heatTo', body, 'helper', 'temperature');
    const name = made(ctx, 'helper', helper as string).name;
    await goto(ctx, '/config/tools/action', 'Open Settings > Tools > Actions');
    const entity = await entityIdFor(ctx, name, 'climate');
    await performAction(ctx, ['action: climate.set_temperature', 'target:', `  entity_id: ${entity}`, 'data:', `  temperature: ${temperature}`, '  hvac_mode: heat'], `Heat ${name} to ${temperature}`);
    const seen = await observe<{ ok: boolean }>(
      ctx,
      '/api/states',
      `(states) => { const c = states.find((s) => s.entity_id === ${JSON.stringify(entity)}); return { done: !!c && c.state === 'heat' && Number(c.attributes.temperature) === ${Number(temperature)}, ok: true }; }`,
      `Read ${name}`,
    );
    return { heating: seen.satisfied };
  },

  // Deletes what this scenario made, newest first (the thermostat and the
  // light lean on the switches and the sensor), each from its own settings.
  async deleteMade(ctx: VerbContext) {
    const all = (ctx.state.get('made:helper') ?? {}) as Record<string, Made>;
    const order = ['climate', 'light', 'sensor', 'switch'];
    const entries = Object.values(all).sort((a, b) => order.indexOf(String(a.id)) - order.indexOf(String(b.id)));
    const left: string[] = [];
    for (const entry of entries) {
      await goto(ctx, '/home', 'Open the Overview');
      const entity = await entityIdFor(ctx, entry.name, String(entry.id)).catch(() => null);
      if (!entity) continue;
      await openSettings(ctx, entry.name, `Open the settings of ${entry.name}`, entity);
      await press(ctx, target('ha-button', { text: 'Delete', within: MORE_INFO }), 'Press Delete');
      await press(ctx, target('ha-button[slot="primaryAction"]', { within: PROMPT }), 'Confirm the delete');
      // A light shown from a switch goes back to being the switch when deleted.
      const gone = await domainState(ctx, String(entry.id), entry.name, { gone: true });
      if (!gone.matches) left.push(`${entry.id} ${entry.name}`);
    }
    return { deleted: entries.length, left: left.join(', '), allGone: left.length === 0 };
  },

  async madeGone(ctx: VerbContext) {
    const all = (ctx.state.get('made:helper') ?? {}) as Record<string, Made>;
    const left: string[] = [];
    for (const entry of Object.values(all)) {
      const seen = await domainState(ctx, String(entry.id), entry.name, { gone: true });
      if (!seen.matches) left.push(`${entry.id} ${entry.name}`);
    }
    return { allGone: left.length === 0, left: left.join(', ') };
  },

  // --- Using them. ---

  async turnOn(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('turnOn', body, 'helper');
    const { made: found, entity } = await helperEntity(ctx, helper as string);
    const stateLine = (text?: string) => target('p.state', { text, within: 'ha-more-info-state-header' });
    await openEntity(ctx, entity, stateLine(), `Open ${found.name}`);
    if (!(await appears(ctx, stateLine('On'), 'See whether it is on', 1_000))) {
      await press(ctx, target('ha-control-switch', { within: MORE_INFO }), `Turn ${found.name} on`);
    }
    return { on: await appears(ctx, stateLine('On'), `Wait for ${found.name} to show On`, 10_000) };
  },

  // The number's own dialog has an input box; a value is taken when the box
  // loses focus, so the name beside it is pressed afterwards.
  async setNumber(ctx: VerbContext, body?: { helper?: string; value?: string }) {
    const { helper, value } = need('setNumber', body, 'helper', 'value');
    const { made: found, entity } = await helperEntity(ctx, helper as string);
    const box = target('input', { within: 'state-card-input_number' });
    await openEntity(ctx, entity, box, `Open ${found.name}`);
    await type(ctx, box, String(value), `Enter ${value}`);
    await press(ctx, target('state-info', { within: 'state-card-input_number' }), 'Leave the box');
    return { set: true };
  },

  async chooseOption(ctx: VerbContext, body?: { helper?: string; option?: string }) {
    const { helper, option } = need('chooseOption', body, 'helper', 'option');
    const { made: found, entity } = await helperEntity(ctx, helper as string);
    const menu = target('ha-control-select-menu', { within: 'state-card-input_select' });
    await openEntity(ctx, entity, menu, `Open ${found.name}`);
    await press(ctx, menu, 'Open the options');
    await press(ctx, target('ha-dropdown-item', { text: option as string, within: 'ha-control-select-menu' }), `Choose "${option}"`);
    return { chosen: true };
  },

  // --- Changing them in their settings. ---

  async changeNumberRange(ctx: VerbContext, body?: { helper?: string; min?: string; max?: string }) {
    const { helper, min, max } = need('changeNumberRange', body, 'helper', 'min', 'max');
    const found = made(ctx, 'helper', helper as string);
    await openSettings(ctx, found.name, `Open the settings of ${found.name}`);
    await fill(ctx, SETTINGS, 'Minimum value', min as string);
    await fill(ctx, SETTINGS, 'Maximum value', max as string);
    return { updated: await update(ctx) };
  },

  async rename(ctx: VerbContext, body?: { helper?: string; name?: string }) {
    const { helper, name } = need('rename', body, 'helper', 'name');
    const found = made(ctx, 'helper', helper as string);
    const named = sameTag(found.name, name as string);
    await openSettings(ctx, found.name, `Open the settings of ${found.name}`);
    await fill(ctx, SETTINGS, 'Name', named);
    const updated = await update(ctx);
    remember(ctx, 'helper', name as string, { name: named, id: found.id, previous: found.name });
    return { updated };
  },

  async remove(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('remove', body, 'helper');
    const found = made(ctx, 'helper', helper as string);
    await openSettings(ctx, found.name, `Open the settings of ${found.name}`);
    await press(ctx, target('ha-button', { text: 'Delete', within: SETTINGS }), 'Press Delete');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: PROMPT }), 'Confirm the delete');
    return { removed: (await reported(ctx, found.name, { gone: true })).matches };
  },

  // --- What it shows. ---

  async state(ctx: VerbContext, body?: { helper?: string; state?: string }) {
    const { helper, state } = need('state', body, 'helper', 'state');
    const found = made(ctx, 'helper', helper as string);
    const seen = await reported(ctx, found.name, { state: state as string });
    return { found: seen.count === 1, matches: seen.matches, actual: seen.state };
  },

  // A sum group against its members, as Home Assistant reports them, within
  // the precision the group shows.
  async sumOf(ctx: VerbContext, body?: { helper?: string; first?: string; second?: string }) {
    const { helper, first, second } = need('sumOf', body, 'helper', 'first', 'second');
    const group = made(ctx, 'helper', helper as string).name;
    const seen = await observe<{ group: string | null; sum: number | null }>(
      ctx,
      '/api/states',
      `(states) => {
        const byName = (name) => states.find((s) => s.attributes && s.attributes.friendly_name === name);
        const g = byName(${JSON.stringify(group)});
        const a = byName(${JSON.stringify(first)});
        const b = byName(${JSON.stringify(second)});
        if (!g || !a || !b) return { done: false, group: g ? g.state : null, sum: null };
        const sum = Number(a.state) + Number(b.state);
        const decimals = (g.state.split('.')[1] ?? '').length;
        // Half a unit in the last place the group shows, plus float noise.
        const done = !Number.isNaN(Number(g.state)) && Math.abs(Number(g.state) - sum) <= 0.5 * 10 ** -decimals + 1e-9;
        return { done, group: g.state, sum };
      }`,
      `Read "${group}" and its members`,
    );
    return { equal: seen.satisfied, group: seen.data?.group ?? null, sum: seen.data?.sum ?? null };
  },

  async gone(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('gone', body, 'helper');
    const found = made(ctx, 'helper', helper as string);
    const seen = await reported(ctx, found.name, { gone: true });
    return { gone: seen.matches, remaining: seen.count };
  },

  async isListed(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('isListed', body, 'helper');
    const found = made(ctx, 'helper', helper as string);
    return { name: found.name, listed: await listed(ctx, HELPER_LIST, found.name, 10_000) };
  },

  async stillListed(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('stillListed', body, 'helper');
    const found = made(ctx, 'helper', helper as string);
    const onList = (await currentPath(ctx)).startsWith(HELPER_LIST.path);
    return { name: found.name, listed: await listed(ctx, HELPER_LIST, found.name, 10_000, !onList) };
  },

  async isNotListed(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('isNotListed', body, 'helper');
    const all = (ctx.state.get('made:helper') ?? {}) as Record<string, Made>;
    const renamed = Object.values(all).find((entry) => entry.previous && entry.previous.split(' ').slice(0, -1).join(' ') === helper);
    const name = renamed?.previous ?? made(ctx, 'helper', helper as string).name;
    const onList = (await currentPath(ctx)).startsWith(HELPER_LIST.path);
    return { name, listed: await listed(ctx, HELPER_LIST, name, ABSENT_AFTER_MS, !onList) };
  },
};

export const verbsMeta = {
  havePowerSensors: { title: 'Two power sensors of its own' },
  createPowerGroup: { title: 'Create a sum group of the power sensors' },
  createIntegral: { title: 'Create an integral sensor' },
  powerSum: { title: 'Check the group sums its members' },
  keepsGrowing: { title: 'Watch the integral grow' },
  haveDeviceSwitchInRoom: { title: 'A switch on its own device, in a room' },
  showThatSwitchAsLight: { title: 'Show that switch as a light' },
  lightInRoom: { title: "Check the light's room" },
  createToggle: { title: 'Create a toggle helper' },
  createNumber: { title: 'Create a number helper' },
  createDropdown: { title: 'Create a dropdown helper' },
  haveToggle: { title: 'Have a toggle helper' },
  haveNumber: { title: 'Have a number helper' },
  haveSumGroup: { title: 'Have a group helper that adds sensors up' },
  sumOf: { title: 'Compare a group with its members' },
  startTemplateSensor: { title: 'Start a template sensor helper' },
  writeCountTemplate: { title: 'Write a template that counts lights on' },
  previewMatches: { title: 'Read the live preview' },
  finishFlow: { title: 'Finish creating the helper' },
  countsLightsOn: { title: 'Compare the sensor with the lights on' },
  createTimer: { title: 'Create a timer helper' },
  automationForTimer: { title: 'Create an automation for when the timer finishes' },
  startTimer: { title: 'Start the timer' },
  afterTimer: { title: 'Check what happened when the timer finished' },
  createSchedule: { title: 'Create a schedule helper with a block' },
  moveBlock: { title: 'Drag a schedule block' },
  saveSchedule: { title: 'Save the schedule change' },
  blockStart: { title: "Read where the schedule's block starts" },
  haveSwitch: { title: 'Have a switch of its own' },
  haveTemperature: { title: 'Have a temperature sensor of its own' },
  showAsLight: { title: 'Show the switch as a light' },
  lightListed: { title: "Read the light's row in the helper list" },
  switchLight: { title: 'Turn the light on or off' },
  switchIs: { title: "Read a switch's state in Home Assistant" },
  createThermostat: { title: 'Create a generic thermostat' },
  heatTo: { title: 'Set the thermostat to heat to a temperature' },
  deleteMade: { title: 'Delete what the scenario made' },
  madeGone: { title: 'Check nothing the scenario made is left' },
  turnOn: { title: 'Turn a toggle helper on' },
  setNumber: { title: 'Set a number helper' },
  chooseOption: { title: 'Choose a dropdown option' },
  changeNumberRange: { title: "Change a number helper's range" },
  rename: { title: 'Rename a helper' },
  remove: { title: 'Delete a helper' },
  state: { title: "Read a helper's state in Home Assistant" },
  gone: { title: 'Check the helper no longer exists' },
  isListed: { title: 'Find the helper in the list' },
  stillListed: { title: 'Check the helper is still listed' },
  isNotListed: { title: 'Check the helper is not in the list' },
};
