import type { VerbContext } from '@sageox/attest';

import { capture, goto, paste, press, read, target, type, until, waitFor } from './home.js';
import { key, markIconButton, markIn, markOne, MORE_INFO, openDetailsOf, pickOption, remembered, tag, TILE_INFO, toggleInDetails, untilState } from './more-info.js';
import { dialogClosed } from './settings.js';

// The Maintenance dashboard (/maintenance, src/panels/maintenance in
// home-assistant/frontend): every battery sensor (and battery or problem
// binary sensor) in the home, one tile each, by room. A battery that has
// dropped off reads "Unavailable" on its tile; that is what needs attention.
//
// The demo has nothing that drops off, and making a device go offline is up
// to its integration. A scenario therefore builds its own: a Template sensor
// helper (a battery level) whose availability follows a Toggle helper, both
// tagged per run, so switching the toggle is the device dropping off or
// coming back. Both are removed at the end.
//
// Template helpers are also made here for other panels (History, Climate):
// `makeTemplate`, `putInRoom` and `deleteEntity` are exported for them.

const HELPERS = 'ha-config-helpers';
const CREATE_DIALOG = 'dialog-helper-detail';
const FLOW = 'dialog-data-entry-flow';
const PROMPT = 'dialog-box';

/** A Template helper as its form asks for it. */
export interface TemplateSpec {
  /** The kind as Create helper > Template lists it: "Sensor", "Binary sensor". */
  kind: 'Sensor' | 'Binary sensor';
  name: string;
  state: string;
  deviceClass?: string;
  unit?: string;
  /** The state class as the form lists it ("Total increasing", "Measurement"). */
  stateClass?: string;
  /** Template that decides whether the entity is available (Additional options). */
  availability?: string;
}

/** Settings > Helpers > Create helper: the dialog listing every kind. */
async function openCreateHelper(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/config/helpers', 'Open Settings > Helpers');
  // The floating Create helper, or the one in the middle of an empty page.
  await waitFor(ctx, target('ha-button', { text: 'Create helper', within: HELPERS }), 'Wait for Helpers', 20_000);
  const create = await markOne(ctx, `(ha) => ha.deepAll('ha-button', ha.deepAll('${HELPERS}')[0] || document).filter(ha.visible).filter((b) => (b.innerText || '').trim() === 'Create helper').slice(0, 1)`, 'Find Create helper');
  await press(ctx, target(create), 'Press Create helper');
}

/** The one visible text field labeled `label` in the open flow form, as a press/type target. */
async function flowField(ctx: VerbContext, label: string) {
  const mark = await markOne(
    ctx,
    `(ha) => ha.deepAll('ha-input', ha.deepAll('${FLOW}')[0] || document).filter((h) => ha.visible(h) && h.label === ${JSON.stringify(label)}).map((h) => ha.deepAll('input', h)[0])`,
    `Find the "${label}" field`,
  );
  return target(mark);
}

/** Open the form's list picker labeled `label` (its face shows the label) and pick `option`. */
async function pickInFlow(ctx: VerbContext, label: string, option: string): Promise<void> {
  await press(ctx, target('ha-combo-box-item', { textIncludes: label, within: FLOW }), `Open ${label}`);
  await pickOption(ctx, option);
}

// The flow's main button: Submit on the form, Finish once HA made the entry.
const FLOW_BUTTON = `(ha) => {
  const flow = ha.deepAll('${FLOW}')[0];
  return flow ? ha.deepAll('ha-button[slot="primaryAction"]', flow).filter(ha.visible).map((b) => (b.innerText || '').trim())[0] || '' : '';
}`;

/** Create helper > Template > `kind`, fill the form, Submit, Finish. Returns the name and whether HA made it. */
export async function makeTemplate(ctx: VerbContext, spec: TemplateSpec): Promise<{ name: string; created: boolean }> {
  await openCreateHelper(ctx);
  const choice = target('ha-list-item', { text: 'Template', within: CREATE_DIALOG });
  // The list loads every helper integration's name first; on a busy host
  // that has taken over 10 s.
  await waitFor(ctx, choice, 'Wait for the kinds of helper', 30_000);
  await press(ctx, choice, 'Choose Template');
  const kind = target('ha-list-item', { text: spec.kind, within: FLOW });
  await waitFor(ctx, kind, 'Wait for the kinds of template');
  await press(ctx, kind, `Choose ${spec.kind}`);
  await waitFor(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Wait for the template form');
  await type(ctx, await flowField(ctx, 'Name'), spec.name, `Name it ${spec.name}`);
  const editor = await markOne(ctx, `(ha) => ha.deepAll('.cm-content', ha.deepAll('${FLOW}')[0] || document).filter(ha.visible).slice(0, 1)`, 'Find the state template');
  await paste(ctx, target(editor), spec.state, 'Write the state template');
  // The unit list depends on the device class, so the class comes first.
  if (spec.deviceClass) await pickInFlow(ctx, 'Device class', spec.deviceClass);
  if (spec.unit) await pickInFlow(ctx, 'Unit of measurement', spec.unit);
  if (spec.stateClass) await pickInFlow(ctx, 'State class', spec.stateClass);
  if (spec.availability) {
    await press(ctx, target('ha-expansion-panel', { textIncludes: 'Additional options', within: FLOW }), 'Open Additional options');
    const availability = await markOne(
      ctx,
      `(ha) => ha.deepAll('.cm-content', ha.deepAll('ha-form-expandable', ha.deepAll('${FLOW}')[0] || document)[0] || document).filter(ha.visible).slice(0, 1)`,
      'Find the availability template',
    );
    await paste(ctx, target(availability), spec.availability, 'Write the availability template');
  }
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Submit', within: FLOW }), 'Press Submit');
  const finished = await until<{ button: string }>(ctx, `(ha) => { const button = (${FLOW_BUTTON})(ha); return { done: button === 'Finish', button }; }`, 'Wait for Home Assistant to make it', 15_000);
  if (finished.satisfied) await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Finish', within: FLOW }), 'Press Finish');
  const made = await until(
    ctx,
    `() => ({ done: Object.values(document.querySelector('home-assistant').hass.states).some((s) => s.attributes.friendly_name === ${JSON.stringify(spec.name)}) })`,
    `Wait for "${spec.name}"`,
    15_000,
  );
  return { name: spec.name, created: finished.satisfied && made.satisfied };
}

/** Create helper > Toggle, named `name`. */
export async function makeToggle(ctx: VerbContext, name: string): Promise<{ name: string; created: boolean; entityId: string | null }> {
  await openCreateHelper(ctx);
  await press(ctx, target('ha-list-item', { text: 'Toggle', within: CREATE_DIALOG }), 'Choose Toggle', 30_000);
  const nameField = target('input', { within: 'ha-input_boolean-form' });
  await waitFor(ctx, nameField, 'Wait for the toggle form');
  await type(ctx, nameField, name, 'Name the toggle');
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: CREATE_DIALOG }), 'Press Create');
  const made = await until<{ entityId: string | null }>(
    ctx,
    `() => {
      const found = Object.values(document.querySelector('home-assistant').hass.states).filter((s) => s.attributes.friendly_name === ${JSON.stringify(name)});
      return { done: found.length === 1, entityId: found.length === 1 ? found[0].entity_id : null };
    }`,
    `Wait for "${name}"`,
    15_000,
  );
  return { name, created: made.satisfied, entityId: made.data?.entityId ?? null };
}

/** The entity's details > Settings. */
async function openEntitySettings(ctx: VerbContext, name: string): Promise<void> {
  await openDetailsOf(ctx, name);
  await press(ctx, target(await markIconButton(ctx, 'Settings', MORE_INFO)), 'Open its settings');
  await waitFor(ctx, target('ha-button', { text: 'Update', within: MORE_INFO }), 'Wait for its settings');
}

/** The entity's settings: its area field, the room, Update. Returns the room Home Assistant then reports for it. */
export async function putInRoom(ctx: VerbContext, name: string, room: string): Promise<{ room: string | null; inRoom: boolean }> {
  await openEntitySettings(ctx, name);
  await press(ctx, target(await markIn(ctx, MORE_INFO, 'ha-area-picker', null, 'Find the area field')), 'Open the area picker');
  await pickOption(ctx, room);
  await press(ctx, target('ha-button', { text: 'Update', within: MORE_INFO }), 'Press Update');
  const placed = await until<{ room: string | null }>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant').hass;
      const state = Object.values(hass.states).find((s) => s.attributes.friendly_name === ${JSON.stringify(name)});
      const entry = state ? hass.entities[state.entity_id] : undefined;
      const area = entry && entry.area_id ? hass.areas[entry.area_id] : undefined;
      return { done: !!area && area.name === ${JSON.stringify(room)}, room: area ? area.name : null };
    }`,
    `Wait for ${name} to be in ${room}`,
    10_000,
  );
  // Close the details the way a person does: HA steps the browser back when a
  // dialog closes, and a navigation started before that lands is undone by it.
  const { open } = await read<{ open: boolean }>(ctx, `(ha) => ({ open: ha.deepAll('${MORE_INFO}').some((d) => ha.deepAll('*', d).some(ha.visible)) })`, 'Are the details still open?');
  if (open) await key(ctx, 'Escape', 'Close the details');
  await dialogClosed(ctx, MORE_INFO);
  return { room: placed.data?.room ?? null, inRoom: placed.satisfied };
}

/**
 * The Template helper's settings > "Template options": write a new state
 * template, Submit (and Finish, if Home Assistant shows a last step).
 * Returns the state Home Assistant then reports.
 */
export async function changeTemplateState(ctx: VerbContext, name: string, state: string, expect: string): Promise<{ changed: boolean; state: string | null }> {
  await openEntitySettings(ctx, name);
  await press(ctx, target('ha-list-item-button', { textIncludes: 'Template options', within: MORE_INFO }), 'Open Template options');
  await waitFor(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Wait for the template form');
  const editor = await markOne(ctx, `(ha) => ha.deepAll('.cm-content', ha.deepAll('${FLOW}')[0] || document).filter(ha.visible).slice(0, 1)`, 'Find the state template');
  await paste(ctx, target(editor), state, 'Write the new state template');
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Press Submit');
  const done = await until<{ button: string; open: boolean }>(
    ctx,
    `(ha) => { const button = (${FLOW_BUTTON})(ha); const open = ha.deepAll('${FLOW}').some((f) => ha.deepAll('ha-button', f).some(ha.visible)); return { done: !open || button === 'Finish', button, open }; }`,
    'Wait for Home Assistant to save it',
    15_000,
  );
  if (done.data?.open && done.data.button === 'Finish') await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Finish', within: FLOW }), 'Press Finish');
  // A numeric sensor reports what the template renders as a float ("5.0").
  const seen = await untilState(ctx, name, `Number(stateObj.state) === ${Number(expect)}`, `Wait for ${name} to read ${expect}`);
  await dialogClosed(ctx, FLOW);
  return { changed: seen.satisfied, state: seen.state };
}

/** The entity's settings > Delete, confirmed; true once it is gone. */
export async function deleteEntity(ctx: VerbContext, name: string): Promise<boolean> {
  const goneSource = `() => ({ done: !Object.values(document.querySelector('home-assistant').hass.states).some((s) => s.attributes.friendly_name === ${JSON.stringify(name)}) })`;
  let gone = false;
  // A confirmation pressed while its dialog is still opening may not register
  // under load (the entity stays); a person tries again.
  for (let attempt = 1; attempt <= 2 && !gone; attempt += 1) {
    await openEntitySettings(ctx, name);
    await press(ctx, target('ha-button', { text: 'Delete', within: MORE_INFO }), attempt === 1 ? 'Press Delete' : 'Press Delete again');
    const confirm = target('ha-button[slot="primaryAction"]', { within: PROMPT });
    await waitFor(ctx, confirm, 'Wait for the confirmation');
    await press(ctx, confirm, 'Confirm Delete');
    gone = (await until(ctx, goneSource, `Wait for "${name}" to be gone`, 15_000)).satisfied;
    await dialogClosed(ctx, MORE_INFO);
  }
  return gone;
}

/** The tile Maintenance shows for the sensor: its name and state line, once drawn. */
async function maintenanceTile(ctx: VerbContext, name: string, condition: string, label: string): Promise<{ listed: boolean; state: string; satisfied: boolean }> {
  const settled = await until<{ listed: boolean; state: string }>(
    ctx,
    `(ha) => {
      ${TILE_INFO}
      const panel = ha.deepAll('ha-panel-maintenance').find(ha.visible);
      const tiles = panel ? ha.deepAll('hui-tile-card', panel).filter(ha.visible) : [];
      const info = tiles.map((t) => ha.deepAll('ha-tile-info', t)[0]).filter(Boolean).map(tileInfo).find((i) => i.name === ${JSON.stringify(name)});
      const listed = !!info;
      const state = info ? info.state : '';
      return { done: ${condition}, listed, state };
    }`,
    label,
    20_000,
  );
  return { listed: settled.data?.listed ?? false, state: settled.data?.state ?? '', satisfied: settled.satisfied };
}

function sensorNamed(ctx: VerbContext, device: string): string {
  return remembered(ctx, `maintenance:${device}`);
}

export const verbs = {
  // A battery sensor of this run's own that has dropped off: a Template
  // sensor (battery, 80 %) available only while its "online" toggle is on,
  // which starts off.
  async droppedOffBattery(ctx: VerbContext, body?: { device?: string }): Promise<{ sensor: string; created: boolean; unavailable: boolean }> {
    if (!body?.device) throw new Error('droppedOffBattery needs the device');
    const runTag = tag();
    const online = await makeToggle(ctx, `${body.device} online ${runTag}`);
    if (!online.entityId) throw new Error(`The toggle "${online.name}" was not made`);
    const sensor = await makeTemplate(ctx, {
      kind: 'Sensor',
      name: `${body.device} ${runTag}`,
      state: '80',
      deviceClass: 'Battery',
      unit: '%',
      availability: `{{ is_state('${online.entityId}', 'on') }}`,
    });
    ctx.state.set(`maintenance:${body.device}`, sensor.name);
    ctx.state.set(`maintenance:${body.device}:online`, online.name);
    const off = await untilState(ctx, sensor.name, "stateObj.state === 'unavailable'", `Wait for ${sensor.name} to be unavailable`);
    return { sensor: sensor.name, created: online.created && sensor.created, unavailable: off.satisfied };
  },

  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    await goto(ctx, '/maintenance', 'Open Maintenance');
    await waitFor(ctx, target('hui-tile-card', { within: 'ha-panel-maintenance' }), 'Wait for Maintenance', 20_000);
    return { opened: true };
  },

  // Maintenance lists the sensor, and its tile says it is unavailable.
  async needsAttention(ctx: VerbContext, body?: { device?: string }): Promise<{ sensor: string; listed: boolean; state: string; unavailable: boolean }> {
    if (!body?.device) throw new Error('needsAttention needs the device');
    const sensor = sensorNamed(ctx, body.device);
    const tile = await maintenanceTile(ctx, sensor, "listed && state === 'Unavailable'", `Find ${sensor} on Maintenance`);
    await capture(ctx, `${sensor} on Maintenance`);
    return { sensor, listed: tile.listed, state: tile.state, unavailable: tile.satisfied };
  },

  // The device comes back: its "online" toggle is switched on from its details.
  async backOnline(ctx: VerbContext, body?: { device?: string }): Promise<{ online: boolean; available: boolean }> {
    if (!body?.device) throw new Error('backOnline needs the device');
    const sensor = sensorNamed(ctx, body.device);
    const online = remembered(ctx, `maintenance:${body.device}:online`);
    await openDetailsOf(ctx, online);
    const on = await toggleInDetails(ctx, online, 'on');
    const back = await untilState(ctx, sensor, "stateObj.state !== 'unavailable'", `Wait for ${sensor} to come back`);
    return { online: on, available: back.satisfied };
  },

  // Back on Maintenance, the tile reads the battery level again, not Unavailable.
  async noLongerNeedsAttention(ctx: VerbContext, body?: { device?: string }): Promise<{ sensor: string; listed: boolean; state: string; fine: boolean }> {
    if (!body?.device) throw new Error('noLongerNeedsAttention needs the device');
    const sensor = sensorNamed(ctx, body.device);
    await goto(ctx, '/maintenance', 'Open Maintenance again');
    const tile = await maintenanceTile(ctx, sensor, "listed && state !== 'Unavailable' && /[0-9]/.test(state)", `Read ${sensor} on Maintenance`);
    await capture(ctx, `${sensor} back on Maintenance`);
    return { sensor, listed: tile.listed, state: tile.state, fine: tile.satisfied };
  },

  // The sensor and its toggle go, each from its own settings.
  async removeDevice(ctx: VerbContext, body?: { device?: string }): Promise<{ removed: boolean }> {
    if (!body?.device) throw new Error('removeDevice needs the device');
    const sensor = await deleteEntity(ctx, sensorNamed(ctx, body.device));
    const online = await deleteEntity(ctx, remembered(ctx, `maintenance:${body.device}:online`));
    return { removed: sensor && online };
  },
};

export const verbsMeta = {
  droppedOffBattery: { title: 'A battery sensor that dropped off' },
  open: { title: 'Open Maintenance' },
  needsAttention: { title: 'Read the sensor on Maintenance' },
  backOnline: { title: 'Bring the sensor back' },
  noLongerNeedsAttention: { title: 'Read the sensor on Maintenance again' },
  removeDevice: { title: 'Remove the sensor' },
};
