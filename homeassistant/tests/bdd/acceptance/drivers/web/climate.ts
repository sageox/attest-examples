import type { VerbContext } from '@sageox/attest';

import { capture, goto, press, read, target, type, until, waitFor } from './home.js';
import { deleteEntity, makeTemplate, putInRoom } from './maintenance.js';
import { markOne, pickOption, remembered, tag } from './more-info.js';
import { dialogClosed } from './settings.js';

// Climate (/climate, src/panels/climate in home-assistant/frontend): one
// section per room, headed by the room's name. A room shows a "Temperature"
// and a "Humidity" tile only for the sensors chosen in the room's own
// settings (Settings > Areas > the room > Edit > Related sensors); a sensor
// must be in the room to be offered there.
//
// The demo has one temperature and one humidity sensor and no room holding
// them, so each room here is this run's own: a room (tagged per run) with a
// Template sensor helper for each reading, chosen as the room's sensors.
// Deleting the room and the sensors at the end leaves nothing behind (a
// deleted sensor would otherwise stay chosen in an onboarding room).

const AREA_DIALOG = 'dialog-area-registry-detail';
// What the room's sensors read: fixed values, so the tiles have something to show.
const TEMPERATURE = '21.5';
const HUMIDITY = '45';

/** The id Home Assistant gave the room named `name`. */
async function areaIdOf(ctx: VerbContext, name: string): Promise<string> {
  const seen = await until<{ id: string | null }>(
    ctx,
    `() => { const found = Object.values(document.querySelector('home-assistant').hass.areas).filter((a) => a.name === ${JSON.stringify(name)}); return { done: found.length === 1, id: found.length === 1 ? found[0].area_id : null }; }`,
    `Find the room ${name}`,
    10_000,
  );
  if (!seen.data?.id) throw new Error(`Expected one room named "${name}"`);
  return seen.data.id;
}

/** Settings > Areas > Add > Create area, named `name`. */
async function createRoom(ctx: VerbContext, name: string): Promise<string> {
  await goto(ctx, '/config/areas/dashboard', 'Open Areas');
  await press(ctx, target('ha-button', { text: 'Add', within: 'ha-config-areas-dashboard' }), 'Press Add', 20_000);
  await press(ctx, target('ha-dropdown-item', { text: 'Create area' }), 'Choose Create area');
  const field = await markOne(ctx, `(ha) => ha.deepAll('ha-input', ha.deepAll('${AREA_DIALOG}')[0] || document).filter((i) => ha.visible(i) && i.label === 'Name').map((i) => ha.deepAll('input', i)[0])`, 'Find the name field');
  await type(ctx, target(field), name, 'Name the room');
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: AREA_DIALOG }), 'Press Create');
  await dialogClosed(ctx, AREA_DIALOG);
  return areaIdOf(ctx, name);
}

/** The room's page > its menu > Edit: the room's settings. */
async function editRoom(ctx: VerbContext, id: string): Promise<void> {
  await goto(ctx, `/config/areas/area/${id}`, 'Open the room');
  await press(ctx, target('ha-dropdown[slot="toolbar-icon"] > ha-icon-button', { within: 'ha-config-area-page' }), 'Open the room menu', 20_000);
  await press(ctx, target('ha-dropdown-item[value="edit"]'), 'Choose Edit');
  await waitFor(ctx, target('ha-button[slot="primaryAction"]', { within: AREA_DIALOG }), 'Wait for the room settings');
}

/** In the room's settings, choose `sensor` in the picker labeled `label`. */
async function chooseSensor(ctx: VerbContext, label: string, sensor: string): Promise<void> {
  const face = await markOne(
    ctx,
    `(ha) => { const picker = ha.deepAll('ha-entity-picker', ha.deepAll('${AREA_DIALOG}')[0] || document).find((p) => ha.visible(p) && p.label === ${JSON.stringify(label)}); return picker ? ha.deepAll('ha-picker-field, ha-combo-box-item', picker).filter(ha.visible).slice(0, 1) : []; }`,
    `Find "${label}"`,
  );
  await press(ctx, target(face), `Open "${label}"`);
  await pickOption(ctx, sensor);
}

export const verbs = {
  // A room of this run's own with a temperature and a humidity sensor in it,
  // both chosen as the room's sensors.
  async roomWithSensors(ctx: VerbContext, body?: { room?: string }): Promise<{ room: string; sensorsChosen: boolean }> {
    if (!body?.room) throw new Error('roomWithSensors needs the room');
    const runTag = tag();
    const room = `${body.room} ${runTag}`;
    const id = await createRoom(ctx, room);
    const temperature = await makeTemplate(ctx, { kind: 'Sensor', name: `${body.room} temperature ${runTag}`, state: TEMPERATURE, deviceClass: 'Temperature', unit: '°C' });
    const humidity = await makeTemplate(ctx, { kind: 'Sensor', name: `${body.room} humidity ${runTag}`, state: HUMIDITY, deviceClass: 'Humidity', unit: '%' });
    ctx.state.set(`climate:${body.room}`, JSON.stringify({ room, id, temperature: temperature.name, humidity: humidity.name }));
    if (!temperature.created || !humidity.created) throw new Error('Home Assistant did not make both sensors');
    await putInRoom(ctx, temperature.name, room);
    await putInRoom(ctx, humidity.name, room);
    await editRoom(ctx, id);
    await chooseSensor(ctx, 'Temperature sensor', temperature.name);
    await chooseSensor(ctx, 'Humidity sensor', humidity.name);
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: AREA_DIALOG }), 'Press Update');
    await dialogClosed(ctx, AREA_DIALOG);
    const chosen = await until(
      ctx,
      `() => {
        const hass = document.querySelector('home-assistant').hass;
        const area = hass.areas[${JSON.stringify(id)}];
        const named = (entityId) => entityId && hass.states[entityId] ? hass.states[entityId].attributes.friendly_name : null;
        return { done: !!area && named(area.temperature_entity_id) === ${JSON.stringify(temperature.name)} && named(area.humidity_entity_id) === ${JSON.stringify(humidity.name)} };
      }`,
      `Wait for ${room}'s sensors`,
      10_000,
    );
    return { room, sensorsChosen: chosen.satisfied };
  },

  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    await goto(ctx, '/climate', 'Open Climate');
    await waitFor(ctx, target('hui-tile-card', { within: 'ha-panel-climate' }), 'Wait for Climate', 20_000);
    return { opened: true };
  },

  // Climate draws the room's heading, and under it a Temperature and a
  // Humidity tile reading the room's sensors.
  async roomReadings(ctx: VerbContext, body?: { room?: string }): Promise<{ room: string; heading: boolean; temperature: string; humidity: string; both: boolean }> {
    if (!body?.room) throw new Error('roomReadings needs the room');
    const made = JSON.parse(remembered(ctx, `climate:${body.room}`)) as { room: string; temperature: string; humidity: string };
    const ids = await read<{ temperature: string | null; humidity: string | null }>(
      ctx,
      `() => {
        const states = Object.values(document.querySelector('home-assistant').hass.states);
        const id = (name) => { const s = states.find((x) => x.attributes.friendly_name === name); return s ? s.entity_id : null; };
        return { temperature: id(${JSON.stringify(made.temperature)}), humidity: id(${JSON.stringify(made.humidity)}) };
      }`,
      'Find the room sensors',
    );
    const seen = await until<{ heading: boolean; temperature: string; humidity: string }>(
      ctx,
      `(ha) => {
        const panel = ha.deepAll('ha-panel-climate').find(ha.visible);
        const headings = panel ? ha.deepAll('hui-heading-card', panel).filter(ha.visible).map((h) => (h.innerText || ha.deepAll('*', h).map((e) => e.shadowRoot ? e.shadowRoot.textContent : '').join(' ') || '').trim()) : [];
        const heading = headings.some((t) => t.includes(${JSON.stringify(made.room)}));
        const tileFor = (entity) => {
          const tile = panel ? ha.deepAll('hui-tile-card', panel).filter(ha.visible).find((t) => t._config && t._config.entity === entity) : null;
          const info = tile ? ha.deepAll('ha-tile-info', tile)[0] : null;
          return info ? (info.innerText || '').replace(/\\s+/g, ' ').trim() : '';
        };
        const temperature = tileFor(${JSON.stringify(ids.temperature)});
        const humidity = tileFor(${JSON.stringify(ids.humidity)});
        return { done: heading && temperature.includes(${JSON.stringify(TEMPERATURE)}) && humidity.includes(${JSON.stringify(HUMIDITY)}), heading, temperature, humidity };
      }`,
      `Wait for ${made.room} on Climate`,
      20_000,
    );
    await capture(ctx, `${made.room} on Climate`);
    return { room: made.room, heading: seen.data?.heading ?? false, temperature: seen.data?.temperature ?? '', humidity: seen.data?.humidity ?? '', both: seen.satisfied };
  },

  // The room (its page > menu > Delete, confirmed), then its two sensors.
  async removeRoom(ctx: VerbContext, body?: { room?: string }): Promise<{ removed: boolean }> {
    if (!body?.room) throw new Error('removeRoom needs the room');
    const made = JSON.parse(remembered(ctx, `climate:${body.room}`)) as { id: string; temperature: string; humidity: string };
    await goto(ctx, `/config/areas/area/${made.id}`, 'Open the room');
    await press(ctx, target('ha-dropdown[slot="toolbar-icon"] > ha-icon-button', { within: 'ha-config-area-page' }), 'Open the room menu', 20_000);
    await press(ctx, target('ha-dropdown-item[value="delete"]'), 'Choose Delete');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Confirm Delete');
    await dialogClosed(ctx, 'dialog-box');
    const roomGone = await until(ctx, `() => ({ done: !Object.keys(document.querySelector('home-assistant').hass.areas).includes(${JSON.stringify(made.id)}) })`, 'Wait for the room to go', 10_000);
    const temperature = await deleteEntity(ctx, made.temperature);
    const humidity = await deleteEntity(ctx, made.humidity);
    return { removed: roomGone.satisfied && temperature && humidity };
  },
};

export const verbsMeta = {
  roomWithSensors: { title: 'A room with its own sensors' },
  open: { title: 'Open Climate' },
  roomReadings: { title: "Read the room's temperature and humidity" },
  removeRoom: { title: 'Remove the room and its sensors' },
};
