import type { VerbContext } from '@sageox/attest';

import { areaNamed } from './areas.js';
import { capture, goto, observe, press, read, target, type, until, waitFor } from './home.js';
import { verbs as mqtt } from './mqtt.js';
import {
  TEXT,
  createAutomationFromYaml,
  dialogClosed,
  fieldLabeled,
  performAction,
  present,
  pressFound,
  remembered,
  required,
  slugify,
  unique,
} from './settings.js';

// Settings > Devices & services > Devices: finding a device, its own page and
// controls, the dashboard it can be added to, and renaming it. The parallel
// scenarios use demo devices no other scenario changes: "Speed" (a select),
// "volume" (a number), "Outside Temperature" (sensors) and "Living Room
// Window". The rename runs alone (@restart) because it changes entity IDs.

/** A device the scenario renamed goes by the per-run name the rename gave it. */
function currentName(ctx: VerbContext, stepName: string): string {
  const renamed = ctx.state.get(`renamed:${stepName}`);
  return typeof renamed === 'string' ? renamed : stepName;
}

/** Open a device's page by the name Devices shows for it. */
async function openDevice(ctx: VerbContext, name: string): Promise<string> {
  const { id } = await read<{ id: string | null }>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant').hass;
      const match = Object.values(hass.devices).find((d) => (d.name_by_user || d.name) === ${JSON.stringify(name)});
      return { id: match ? match.id : null };
    }`,
    `Find the ${name} device`,
  );
  if (!id) throw new Error(`no device is called "${name}"`);
  ctx.state.set('deviceName', name);
  await goto(ctx, `/config/devices/device/${id}`, `Open ${name}`);
  await waitFor(ctx, target('ha-button', { text: 'Add to…', within: 'ha-config-device-page' }), `Wait for the page of ${name}`, 20_000);
  return id;
}

/** Page-side source: the Devices list rows on screen, by column, or null off the list. */
const DEVICE_ROWS = `(ha) => {
  const page = ha.deepAll('ha-config-devices-dashboard')[0];
  if (!page || !ha.visible(page)) return null;
  const headers = ha.deepAll('.mdc-data-table__header-cell', page).map((h) => ha.text(h));
  const cell = (cells, name) => (headers.indexOf(name) >= 0 && cells[headers.indexOf(name)] ? ha.text(cells[headers.indexOf(name)]) : '');
  return ha.deepAll('.mdc-data-table__row', page).filter(ha.visible)
    .map((r) => [...r.querySelectorAll('.mdc-data-table__cell')])
    .filter((cells) => cells.length > 1)
    .map((cells) => ({ device: cell(cells, 'Device'), area: cell(cells, 'Area') }));
}`;

/** Page-side source: what the devices list's own search field holds. */
// Its placeholder counts what is listed: "Search 27 devices", "Search 1 device".
const SEARCH_VALUE = `((ha) => { const input = ha.deepAll('input').find((i) => ha.visible(i) && /^Search \\d+ devices?$/.test(i.placeholder)); return input ? input.value : null; })`;

/** Open the Devices list, unless it is already showing (a search or filter in place). */
async function onDevicesList(ctx: VerbContext, search: string): Promise<void> {
  const { showing } = await read<{ showing: boolean }>(ctx, `(ha) => ({ showing: (${DEVICE_ROWS})(ha) !== null })`, 'Check for the devices list');
  if (showing) return;
  await goto(ctx, `/config/devices/dashboard?search=${encodeURIComponent(search)}`, `Search Devices for ${search}`);
  await waitFor(ctx, target('ha-data-table', { within: 'ha-config-devices-dashboard' }), 'Wait for the devices list', 20_000);
}

/** Page-side source: which kinds of control the device page draws right now. */
const CONTROLS = `(ha) => {
  const page = ha.deepAll('ha-config-device-page')[0];
  const shown = (row, control) => !!page && ha.deepAll(row, page).some((r) => ha.visible(r) && ha.deepAll(control, r).some(ha.visible));
  return { number: shown('hui-number-entity-row', 'ha-slider'), select: shown('hui-select-entity-row', 'ha-select') };
}`;

/** The dashboard the scenario created with the shared "creates a dashboard named" step. */
function createdDashboard(ctx: VerbContext): { title: string; urlPath: string } {
  const title = remembered(ctx, 'dashboardTitle', 'dashboard');
  // The step remembers where the dashboard opened, "/<url_path>/<view>".
  const urlPath = remembered(ctx, 'dashboardPath', 'dashboard').split('/')[1] ?? '';
  return { title, urlPath };
}

/** The device's id and how Home Assistant holds it, from the page's own registry copy (hass.devices). */
const DEVICE_RECORD = (name: string) => `() => {
  const hass = document.querySelector('home-assistant').hass;
  const d = Object.values(hass.devices).find((x) => (x.name_by_user || x.name) === ${JSON.stringify(name)});
  return { id: d ? d.id : null, disabledBy: d ? d.disabled_by : null };
}`;

/** Every row of the devices list as drawn, or null off the list; `drawn` once its table is on screen. */
const DEVICES_DRAWN = `(ha) => { const page = ha.deepAll('ha-config-devices-dashboard')[0]; return !!page && ha.deepAll('ha-data-table', page).some(ha.visible); }`;

/** The devices list searched for `name`, disabled devices shown or not (HA's own link form: ?status=disabled). */
async function devicesSearched(ctx: VerbContext, name: string, withDisabled: boolean): Promise<{ drawn: boolean; listed: boolean; rows: number }> {
  await goto(ctx, `/config/devices/dashboard?${withDisabled ? 'status=disabled&' : ''}search=${encodeURIComponent(name)}`, `Search Devices for ${name}${withDisabled ? ', disabled ones too' : ''}`);
  const seen = await until<{ drawn: boolean; listed: boolean; rows: number }>(
    ctx,
    `(ha) => {
      const drawn = (${DEVICES_DRAWN})(ha);
      const rows = (${DEVICE_ROWS})(ha) || [];
      const empty = ha.deepAll('.mdc-data-table__row.empty-row, .empty-row').some(ha.visible) || ha.deepAll('ha-data-table').some((t) => ha.visible(t) && /No devices|No matching/i.test(t.shadowRoot ? t.shadowRoot.textContent : ''));
      const listed = rows.some((r) => r.device === ${JSON.stringify(name)});
      return { done: drawn && (listed || rows.length > 0 || empty), drawn, listed, rows: rows.length };
    }`,
    `Read the devices list for ${name}`,
    15_000,
  );
  await capture(ctx, `Devices: ${name}`);
  return { drawn: seen.data?.drawn === true, listed: seen.data?.listed === true, rows: seen.data?.rows ?? 0 };
}

export const verbs = {
  // An MQTT device with one temperature sensor: announced (not retained, so
  // the shared broker does not hand it to other instances later), reporting a
  // reading, then reporting itself offline, which is how a device that left
  // the home looks. Its tagged name stands in for the step's name.
  async haveGoneDevice(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; announced: boolean; offline: boolean }> {
    const stepName = required(body?.device, 'device');
    const device = unique(stepName);
    ctx.state.set(`renamed:${stepName}`, device);
    const node = slugify(device);
    const config = {
      name: 'Temperature',
      unique_id: `${node}_temperature`,
      state_topic: `${node}/temperature`,
      availability_topic: `${node}/availability`,
      device_class: 'temperature',
      unit_of_measurement: '°C',
      device: { identifiers: [node], name: device, manufacturer: 'Attest', model: 'Thermostat' },
    };
    await mqtt.publish(ctx, { topic: `homeassistant/sensor/${node}/temperature/config`, payload: JSON.stringify(config) });
    await mqtt.publish(ctx, { topic: `${node}/availability`, payload: 'online' });
    await mqtt.publish(ctx, { topic: `${node}/temperature`, payload: '21.5' });
    const sensor = `${device} Temperature`;
    const announced = await observe(ctx, '/api/states', `(states) => ({ done: states.some((s) => s.attributes.friendly_name === ${JSON.stringify(sensor)} && s.state === '21.5') })`, `Wait for ${sensor} to report`, 15_000);
    await mqtt.publish(ctx, { topic: `${node}/availability`, payload: 'offline' });
    const offline = await observe(ctx, '/api/states', `(states) => ({ done: states.some((s) => s.attributes.friendly_name === ${JSON.stringify(sensor)} && s.state === 'unavailable') })`, `Wait for ${sensor} to go offline`, 15_000);
    return { device, announced: announced.satisfied, offline: offline.satisfied };
  },

  // The device page's settings (pencil) > Enabled off > Update. When this is
  // the last enabled device of its integration entry, Home Assistant offers
  // to disable the whole integration too; a person disabling one device says No.
  async disableDevice(ctx: VerbContext, body?: { device?: string }): Promise<{ disabled: boolean; askedAboutIntegration: boolean }> {
    const name = currentName(ctx, required(body?.device, 'device'));
    await openDevice(ctx, name);
    const dialog = 'dialog-device-registry-detail';
    await press(ctx, target('ha-icon-button#edit-settings-button', { within: 'ha-config-device-page' }), 'Open the device settings');
    await waitFor(ctx, target('ha-switch', { within: dialog }), 'Wait for the device settings');
    await press(ctx, target('ha-switch', { within: dialog }), 'Turn Enabled off');
    await press(ctx, target('ha-button', { text: 'Update', within: dialog }), 'Press Update');
    const no = target('ha-button', { text: 'No', within: 'dialog-box' });
    const askedAboutIntegration = await present(ctx, no, 'Check whether Home Assistant asks about the whole integration', 3_000);
    if (askedAboutIntegration) await press(ctx, no, 'Keep the integration enabled');
    await dialogClosed(ctx, dialog);
    const seen = await until<{ disabledBy: string | null }>(ctx, `() => { const r = (${DEVICE_RECORD(name)})(); return { ...r, done: r.disabledBy === 'user' }; }`, 'Wait for the device to be disabled', 10_000);
    const banner = await present(ctx, target('ha-alert', { textIncludes: 'disabled', within: 'ha-config-device-page' }), 'Look for the disabled notice', 10_000);
    return { disabled: seen.satisfied && banner, askedAboutIntegration };
  },

  // The devices list hides disabled devices; shown with them, this one is
  // there, and Home Assistant holds it as disabled by the user.
  async markedDisabled(ctx: VerbContext, body?: { device?: string }): Promise<{ hiddenByDefault: boolean; listedAsDisabled: boolean }> {
    const name = currentName(ctx, required(body?.device, 'device'));
    const plain = await devicesSearched(ctx, name, false);
    const withDisabled = await devicesSearched(ctx, name, true);
    const { disabledBy } = await read<{ disabledBy: string | null }>(ctx, DEVICE_RECORD(name), `Read how Home Assistant holds ${name}`);
    return { hiddenByDefault: plain.drawn && !plain.listed, listedAsDisabled: withDisabled.listed && disabledBy === 'user' };
  },

  // The device page's Delete: a button of its own when it is the device's
  // only action, otherwise in the menu beside the first action.
  async deleteDevice(ctx: VerbContext, body?: { device?: string }): Promise<{ deleted: boolean }> {
    const name = currentName(ctx, required(body?.device, 'device'));
    const id = await openDevice(ctx, name);
    ctx.state.set(`deletedDevice:${name}`, id);
    const button = target('ha-button', { text: 'Delete', within: 'ha-config-device-page' });
    if (!(await present(ctx, button, 'Look for Delete on the device page', 3_000))) {
      await pressFound(ctx, `(ha) => { const page = ha.deepAll('ha-config-device-page')[0]; return page ? ha.deepAll('ha-dropdown[placement="bottom-end"] > ha-icon-button[slot="trigger"]', page).find(ha.visible) ?? null : null; }`, 'Open the device actions');
      await press(ctx, target('ha-dropdown-item', { text: 'Delete' }), 'Choose Delete');
    } else {
      await press(ctx, button, 'Press Delete');
    }
    const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
    await waitFor(ctx, confirm, 'Wait for the confirmation');
    await press(ctx, confirm, 'Confirm Delete');
    const gone = await until(ctx, `() => { const r = (${DEVICE_RECORD(name)})(); return { done: r.id === null }; }`, `Wait for ${name} to be removed`, 15_000);
    await capture(ctx, `After deleting ${name}`);
    return { deleted: gone.satisfied };
  },

  // A fresh list with disabled devices shown, searched for the name: nothing,
  // and Home Assistant's registry no longer holds the device.
  async deviceGone(ctx: VerbContext, body?: { device?: string }): Promise<{ gone: boolean; listed: boolean; inRegistry: boolean }> {
    const name = currentName(ctx, required(body?.device, 'device'));
    const seen = await devicesSearched(ctx, name, true);
    const { id } = await read<{ id: string | null }>(ctx, DEVICE_RECORD(name), `Look for ${name} in Home Assistant`);
    return { gone: seen.drawn && !seen.listed && id === null, listed: seen.listed, inRegistry: id !== null };
  },

  // A fresh entities list, every status shown, searched for the device's
  // name: no row; and no entity in the registry belongs to the deleted device.
  async noEntitiesLeft(ctx: VerbContext, body?: { device?: string }): Promise<{ none: boolean; rows: string[]; registered: string[] }> {
    const name = currentName(ctx, required(body?.device, 'device'));
    const deviceId = String(ctx.state.get(`deletedDevice:${name}`) ?? '');
    await goto(ctx, `/config/entities?status=&search=${encodeURIComponent(name)}`, `Search Entities for ${name}`);
    const seen = await until<{ drawn: boolean; rows: string[]; registered: string[] }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-config-entities')[0];
        const drawn = !!page && ha.deepAll('ha-data-table', page).some(ha.visible);
        const rows = page ? ha.deepAll('.mdc-data-table__row', page).filter((r) => ha.visible(r) && !r.classList.contains('empty-row')).map((r) => ha.text(r).replace(/\\s+/g, ' ')).filter((t) => t.includes(${JSON.stringify(name)})) : [];
        const hass = document.querySelector('home-assistant').hass;
        const registered = Object.values(hass.entities).filter((e) => e.device_id === ${JSON.stringify(deviceId)} || (e.name || '').startsWith(${JSON.stringify(name)})).map((e) => e.entity_id);
        return { done: drawn && rows.length === 0 && registered.length === 0, drawn, rows, registered };
      }`,
      `Look for entities of ${name}`,
      15_000,
    );
    await capture(ctx, `Entities of ${name}`);
    return { none: seen.satisfied, rows: seen.data?.rows ?? [], registered: seen.data?.registered ?? [] };
  },

  async openDevice(ctx: VerbContext, body?: { device?: string }): Promise<{ opened: boolean }> {
    await openDevice(ctx, required(body?.device, 'device'));
    return { opened: true };
  },

  // The device's select control on its own page (its Controls card).
  async pickOption(ctx: VerbContext, body?: { option?: string }): Promise<{ picked: boolean }> {
    const option = required(body?.option, 'option');
    await press(ctx, target('ha-picker-field', { within: 'hui-select-entity-row' }), 'Open the select control');
    await press(ctx, target('ha-dropdown-item', { text: option, within: 'hui-select-entity-row' }), `Pick ${option}`);
    return { picked: true };
  },

  // HA stores a select's option as a key ("light_speed") and shows its
  // translated label ("Light speed"); the key is the slug of the label.
  async reportsOption(ctx: VerbContext, body?: { device?: string; option?: string }): Promise<{ found: boolean; state: string | null; matches: boolean }> {
    const device = required(body?.device, 'device');
    const key = slugify(required(body?.option, 'option'));
    const seen = await observe<{ done: boolean; found: boolean; state: string | null }>(
      ctx,
      '/api/states',
      `(states) => {
        const s = states.find((x) => x.entity_id.startsWith('select.') && x.attributes.friendly_name === ${JSON.stringify(device)});
        return { done: !!s && s.state === ${JSON.stringify(key)}, found: !!s, state: s ? s.state : null };
      }`,
      `Read the ${device} in Home Assistant`,
    );
    return { found: seen.data?.found === true, state: seen.data?.state ?? null, matches: seen.satisfied };
  },

  // After a reload the control is drawn by itself, without waiting for the
  // device to change state (frontend#53467 lost them until it did).
  async controlStillShown(ctx: VerbContext, body?: { control?: string }): Promise<{ shown: boolean }> {
    const control = required(body?.control, 'control');
    if (control !== 'number' && control !== 'select') throw new Error(`no "${control}" control kind: number or select`);
    const seen = await until<{ done: boolean }>(
      ctx,
      `(ha) => { const c = (${CONTROLS})(ha); return { done: c[${JSON.stringify(control)}] === true }; }`,
      `Wait for the ${control} control`,
      15_000,
    );
    await capture(ctx, `The ${control} control after the reload`);
    return { shown: seen.satisfied };
  },

  // An automation that watches a sensor; it never fires (well below the
  // demo's reading), it only makes the sensor's device related to it.
  async automationWatching(ctx: VerbContext, body?: { name?: string; sensor?: string }): Promise<{ saved: boolean }> {
    const name = required(body?.name, 'automation name');
    const sensor = required(body?.sensor, 'sensor');
    const seen = await observe<{ done: boolean; id: string | null }>(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((x) => x.entity_id.startsWith('sensor.') && x.attributes.friendly_name === ${JSON.stringify(sensor)}); return { done: !!s, id: s ? s.entity_id : null }; }`,
      `Find the ${sensor} sensor`,
    );
    if (!seen.data?.id) throw new Error(`no sensor is called "${sensor}"`);
    const alias = unique(name);
    ctx.state.set(`automation:${name}`, alias);
    const { saved } = await createAutomationFromYaml(
      ctx,
      [
        `alias: "${alias}"`,
        'triggers:',
        '  - trigger: numeric_state',
        `    entity_id: ${seen.data.id}`,
        '    below: -50',
        'conditions: []',
        'actions:',
        '  - action: persistent_notification.create',
        '    data:',
        `      message: "${alias}"`,
        'mode: single',
        '',
      ].join('\n'),
    );
    return { saved };
  },

  // The open device page lists the sensor in its Sensors card and the
  // automation in its Related card (which loads after the page).
  async sensorAndRelated(ctx: VerbContext, body?: { sensor?: string; automation?: string }): Promise<{ sensorShown: boolean; relatedShown: boolean }> {
    const sensor = required(body?.sensor, 'sensor');
    const alias = remembered(ctx, `automation:${required(body?.automation, 'automation name')}`, 'automation');
    const seen = await until<{ done: boolean; sensorShown: boolean; relatedShown: boolean }>(
      ctx,
      `(ha) => {
        const text = ${TEXT};
        const page = ha.deepAll('ha-config-device-page')[0];
        const cards = page ? ha.deepAll('ha-card', page).filter(ha.visible) : [];
        const sensors = cards.find((c) => c.header === 'Sensors');
        const related = cards.find((c) => { const h = c.querySelector('h1'); return !!h && h.textContent.trim().startsWith('Related'); });
        const sensorShown = !!sensors && text(sensors).includes(${JSON.stringify(sensor)});
        const relatedShown = !!related && text(related).includes(${JSON.stringify(alias)});
        return { done: sensorShown && relatedShown, sensorShown, relatedShown };
      }`,
      'Read the Sensors and Related cards',
      15_000,
    );
    await capture(ctx, 'The device page');
    return { sensorShown: seen.data?.sensorShown === true, relatedShown: seen.data?.relatedShown === true };
  },

  // Add to… > Add to a dashboard, onto the dashboard the scenario created.
  async addToDashboard(ctx: VerbContext, body?: { device?: string }): Promise<{ added: boolean; toast: boolean }> {
    const device = required(body?.device, 'device');
    const { title, urlPath } = createdDashboard(ctx);
    await openDevice(ctx, device);
    await press(ctx, target('ha-button', { text: 'Add to…', within: 'ha-config-device-page' }), 'Press Add to…');
    await press(ctx, target('button', { text: 'Add to a dashboard', within: 'dialog-device-add-to' }), 'Choose Add to a dashboard');
    // Choose a view: pick the dashboard; its views load before Next enables.
    await press(ctx, target('ha-picker-field', { within: 'hui-dialog-select-view' }), 'Open the dashboard picker');
    await pressFound(
      ctx,
      `(ha) => ha.deepAll('ha-dropdown-item').filter(ha.visible).find((i) => i.value === ${JSON.stringify(urlPath)}) ?? null`,
      `Choose ${title}`,
    );
    const ready = await until<{ done: boolean }>(
      ctx,
      `(ha) => { const host = ha.deepAll('hui-dialog-select-view')[0]; const next = host ? ha.deepAll('ha-button[slot="primaryAction"]', host)[0] : undefined; return { done: !!next && ha.visible(next) && next.disabled !== true }; }`,
      `Wait for the views of ${title}`,
      10_000,
    );
    if (!ready.satisfied) throw new Error(`${title} offered no view to add to`);
    await capture(ctx, `Adding to ${title}`);
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'hui-dialog-select-view' }), 'Press Next');
    // A sections view asks for a device section; it is saved as suggested.
    await press(ctx, target('ha-button', { text: 'Save', within: 'hui-dialog-edit-section' }), 'Press Save', 15_000);
    const closed = await dialogClosed(ctx, 'hui-dialog-edit-section');
    const toast = await until<{ done: boolean }>(
      ctx,
      `(ha) => ({ done: ha.deepAll('ha-toast').filter(ha.visible).some((t) => (${TEXT})(t).includes(${JSON.stringify(`Added to ${title}`)})) })`,
      'Wait for the confirmation',
      10_000,
    );
    await capture(ctx, 'Added to the dashboard');
    return { added: closed, toast: toast.satisfied };
  },

  // Opened from the sidebar, the way a person gets there: no page refresh.
  // After a reload the step checks the page already showing.
  async onDashboard(ctx: VerbContext, body?: { device?: string; how?: string }): Promise<{ onDashboard: boolean; shown: boolean }> {
    const device = currentName(ctx, required(body?.device, 'device'));
    const { title, urlPath } = createdDashboard(ctx);
    if (body?.how !== 'after-reload') {
      await press(ctx, target('ha-list-item-button', { text: title, within: 'ha-sidebar' }), `Open ${title} from the sidebar`);
    }
    const seen = await until<{ done: boolean; onDashboard: boolean; shown: boolean }>(
      ctx,
      `(ha) => {
        const onDashboard = location.pathname.split('/')[1] === ${JSON.stringify(urlPath)};
        const tiles = ha.deepAll('hui-tile-card').filter(ha.visible);
        const shown = tiles.some((t) => (${TEXT})(t).includes(${JSON.stringify(device)}));
        return { done: onDashboard && shown, onDashboard, shown };
      }`,
      `Find ${device} on ${title}`,
      15_000,
    );
    await capture(ctx, title);
    return { onDashboard: seen.data?.onDashboard === true, shown: seen.data?.shown === true };
  },

  // --- Finding a device -----------------------------------------------------

  async searchForArea(ctx: VerbContext, body?: { area?: string }): Promise<{ searched: boolean }> {
    const area = areaNamed(ctx, required(body?.area, 'area'));
    await goto(ctx, '/config/devices/dashboard', 'Open Devices');
    await waitFor(ctx, target('ha-data-table', { within: 'ha-config-devices-dashboard' }), 'Wait for the devices list', 20_000);
    const { marked } = await read<{ marked: boolean }>(
      ctx,
      `(ha) => { const input = ha.deepAll('input').find((i) => ha.visible(i) && /^Search \\d+ devices?$/.test(i.placeholder)); if (input) input.setAttribute('data-attest-field', 'devices-search'); return { marked: !!input }; }`,
      'Find the search field',
    );
    if (!marked) throw new Error('the devices list has no search field');
    await type(ctx, target('input[data-attest-field="devices-search"]'), area.name, `Search for ${area.name}`);
    return { searched: true };
  },

  // The list on screen, as it stands; opened (searched by name) only if
  // another page is showing.
  async deviceListed(ctx: VerbContext, body?: { device?: string; expect?: string }): Promise<{ listed: boolean; absent: boolean; rows: number }> {
    const device = currentName(ctx, required(body?.device, 'device'));
    await onDevicesList(ctx, device);
    const wantPresent = body?.expect !== 'absent';
    const seen = await until<{ done: boolean; listed: boolean; rows: number }>(
      ctx,
      `(ha) => {
        const rows = (${DEVICE_ROWS})(ha) || [];
        const listed = rows.some((r) => r.device === ${JSON.stringify(device)});
        return { done: ${wantPresent ? 'listed' : 'rows.length > 0 && !listed'}, listed, rows: rows.length };
      }`,
      `Look for ${device} in the devices list`,
      15_000,
    );
    await capture(ctx, 'The devices list');
    const listed = seen.data?.listed === true;
    return { listed, absent: !listed && (seen.data?.rows ?? 0) > 0, rows: seen.data?.rows ?? 0 };
  },

  // The filter pane: the integration, then the area. HA writes both into the
  // page address, which is how they come back after navigating away.
  async filterTo(ctx: VerbContext, body?: { integration?: string; area?: string }): Promise<{ filtered: boolean }> {
    const integration = required(body?.integration, 'integration');
    const area = areaNamed(ctx, required(body?.area, 'area'));
    // The search field's clear button (it shows once there is text).
    await pressFound(ctx, `(ha) => {
      for (const field of ha.deepAll('ha-input-search').filter(ha.visible)) {
        const clear = ha.deepAll('ha-icon-button', field).find((b) => ha.visible(b) && b.closest('slot[name="clear-button"]'));
        if (clear) return clear;
      }
      return null;
    }`, 'Clear the search');
    const cleared = await until<{ done: boolean }>(ctx, `(ha) => ({ done: !new URLSearchParams(location.search).get('search') && ${SEARCH_VALUE}(ha) === '' })`, 'Wait for the search to clear', 10_000);
    if (!cleared.satisfied) throw new Error('the search field did not clear');
    const integrations = target('div.header', { textIncludes: 'Integrations', within: 'ha-filter-integrations' });
    if (!(await present(ctx, integrations, 'Look for the filter pane', 2_000))) {
      await press(ctx, target('ha-filter-pane-chip'), 'Open the filters');
    }
    await press(ctx, integrations, 'Open the integrations filter');
    await press(ctx, target('ha-check-list-item', { text: integration, within: 'ha-filter-integrations' }), `Choose ${integration}`);
    await press(ctx, target('div.header', { textIncludes: 'Areas', within: 'ha-filter-floor-areas' }), 'Open the areas filter');
    await press(ctx, target('ha-list-item-option', { text: area.name, within: 'ha-filter-floor-areas' }), `Choose ${area.name}`);
    const seen = await until<{ done: boolean; domains: string[] }>(
      ctx,
      `(ha) => {
        const integrations = ha.deepAll('ha-filter-integrations')[0];
        const areas = ha.deepAll('ha-filter-floor-areas')[0];
        const domains = integrations && Array.isArray(integrations.value) ? integrations.value : [];
        const areaIds = areas && areas.value && Array.isArray(areas.value.areas) ? areas.value.areas : [];
        return { done: domains.length === 1 && areaIds.includes(${JSON.stringify(area.id)}), domains };
      }`,
      'Wait for both filters',
      10_000,
    );
    ctx.state.set('filterDomains', seen.data?.domains ?? []);
    await capture(ctx, 'The filtered devices list');
    return { filtered: seen.satisfied };
  },

  async awayAndBack(ctx: VerbContext): Promise<{ back: boolean }> {
    await press(ctx, target('a[href="/config/entities"]'), 'Go to Entities');
    await waitFor(ctx, target('ha-data-table', { within: 'ha-config-entities' }), 'Wait for Entities', 20_000);
    await press(ctx, target('a[href="/config/devices"]'), 'Come back to Devices');
    await waitFor(ctx, target('ha-data-table', { within: 'ha-config-devices-dashboard' }), 'Wait for the devices list', 20_000);
    return { back: true };
  },

  async stillFiltered(ctx: VerbContext, body?: { integration?: string; area?: string }): Promise<{ integration: boolean; area: boolean; rowsInArea: boolean }> {
    required(body?.integration, 'integration');
    const area = areaNamed(ctx, required(body?.area, 'area'));
    const domains = (ctx.state.get('filterDomains') as string[] | undefined) ?? [];
    if (domains.length === 0) throw new Error('no integration filter recorded: an earlier step must filter the list');
    const seen = await until<{ done: boolean; integration: boolean; area: boolean; rowsInArea: boolean }>(
      ctx,
      `(ha) => {
        const integrations = ha.deepAll('ha-filter-integrations')[0];
        const areas = ha.deepAll('ha-filter-floor-areas')[0];
        const domains = integrations && Array.isArray(integrations.value) ? integrations.value : [];
        const areaIds = areas && areas.value && Array.isArray(areas.value.areas) ? areas.value.areas : [];
        const rows = (${DEVICE_ROWS})(ha) || [];
        const integration = ${JSON.stringify(domains)}.every((d) => domains.includes(d)) && domains.length === ${domains.length};
        const area = areaIds.length === 1 && areaIds[0] === ${JSON.stringify(area.id)};
        // With no search in place, only the filters can be narrowing the list.
        const rowsInArea = ${SEARCH_VALUE}(ha) === '' && rows.length > 0 && rows.every((r) => r.area === ${JSON.stringify(area.name)});
        return { done: integration && area && rowsInArea, integration, area, rowsInArea };
      }`,
      'Read the filters on the devices list',
      15_000,
    );
    await capture(ctx, 'The devices list after coming back');
    return { integration: seen.data?.integration === true, area: seen.data?.area === true, rowsInArea: seen.data?.rowsInArea === true };
  },

  // --- Renaming a device ----------------------------------------------------

  // An automation that turns a light on by its entity ID (what the visual
  // editor saves when a person picks the light).
  async automationTurnsOn(ctx: VerbContext, body?: { name?: string; light?: string }): Promise<{ saved: boolean }> {
    const name = required(body?.name, 'automation name');
    const lightId = await entityIdNamed(ctx, required(body?.light, 'light'));
    const alias = unique(name);
    ctx.state.set(`automation:${name}`, alias);
    const { saved } = await createAutomationFromYaml(
      ctx,
      [`alias: "${alias}"`, 'triggers: []', 'conditions: []', 'actions:', '  - action: light.turn_on', '    target:', `      entity_id: ${lightId}`, 'mode: single', ''].join('\n'),
    );
    return { saved };
  },

  // Device settings > Name. The new name carries a per-run tag; the original
  // name, device and entity IDs are remembered for the rename back.
  async renameDevice(ctx: VerbContext, body?: { device?: string; to?: string }): Promise<{ renamed: boolean }> {
    const device = required(body?.device, 'device');
    const stepName = required(body?.to, 'new name');
    const newName = unique(stepName);
    const deviceId = await openDevice(ctx, device);
    const { entityIds } = await read<{ entityIds: string[] }>(
      ctx,
      `() => ({ entityIds: Object.values(document.querySelector('home-assistant').hass.entities).filter((e) => e.device_id === ${JSON.stringify(deviceId)}).map((e) => e.entity_id) })`,
      `Read the entities of ${device}`,
    );
    ctx.state.set(`renamed:${stepName}`, newName);
    ctx.state.set(`original:${device}`, { deviceId, entityIds });
    const renamed = await setDeviceName(ctx, newName);
    return { renamed };
  },

  async automationStillTurnsOn(ctx: VerbContext, body?: { name?: string; light?: string }): Promise<{ off: boolean; ran: boolean; on: boolean }> {
    const alias = remembered(ctx, `automation:${required(body?.name, 'automation name')}`, 'automation');
    const lightId = await entityIdNamed(ctx, currentName(ctx, required(body?.light, 'light')));
    const switchedOff = await performAction(ctx, ['action: light.turn_off', 'target:', `  entity_id: ${lightId}`, ''].join('\n'), 'Switch the light off first');
    const off = await stateIs(ctx, lightId, 'off');
    const automationId = await automationEntity(ctx, alias);
    const run = await performAction(ctx, ['action: automation.trigger', 'target:', `  entity_id: ${automationId}`, ''].join('\n'), 'Run the automation');
    const on = await stateIs(ctx, lightId, 'on');
    return { off: switchedOff.performed && off, ran: run.performed, on };
  },

  // The device page's menu > Recreate entity IDs, then confirm the list of
  // changes HA proposes.
  async recreateEntityIds(ctx: VerbContext): Promise<{ warned: boolean; changed: boolean }> {
    const name = String(ctx.state.get('deviceName') ?? '');
    await openDevice(ctx, name);
    await pressFound(ctx, `(ha) => { const page = ha.deepAll('ha-config-device-page')[0]; const menu = page ? ha.deepAll('ha-dropdown[slot="toolbar-icon"]', page)[0] : undefined; return menu ? menu.querySelector('ha-icon-button') : null; }`, 'Open the device menu');
    await press(ctx, target('ha-dropdown-item[value="reset_entity_ids"]'), 'Choose Recreate entity IDs');
    const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
    await waitFor(ctx, confirm, 'Wait for the proposed entity IDs');
    // HA says up front that automations and dashboards keep the old IDs.
    const { warned } = await read<{ warned: boolean }>(
      ctx,
      `(ha) => { const box = ha.deepAll('dialog-box')[0]; return { warned: !!box && (${TEXT})(box).includes('will not change any configuration') }; }`,
      'Read the warning',
    );
    await press(ctx, confirm, 'Press Update');
    await dialogClosed(ctx, 'dialog-box');
    const seen = await observe<{ done: boolean }>(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((x) => x.attributes.friendly_name === ${JSON.stringify(name)}); return { done: !!s && s.entity_id.includes(${JSON.stringify(slugify(name))}) }; }`,
      'Wait for the new entity ID',
    );
    return { warned, changed: seen.satisfied };
  },

  async entityIdFollows(ctx: VerbContext, body?: { entity?: string }): Promise<{ listed: boolean; entityId: string | null; matches: boolean }> {
    const name = currentName(ctx, required(body?.entity, 'entity'));
    // An entity with a name of its own is listed by that name alone (its
    // device has a column); HA's friendly name puts the device in front.
    const own = ctx.state.get('renamedTo') as { newName: string } | undefined;
    const listedAs = own && name.endsWith(` ${own.newName}`) ? own.newName : name;
    await goto(ctx, `/config/entities?search=${encodeURIComponent(listedAs)}`, `Search Entities for ${listedAs}`);
    const listed = await until<{ done: boolean }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-config-entities')[0];
        const headers = page ? ha.deepAll('.mdc-data-table__header-cell', page).map((h) => ha.text(h)) : [];
        const rows = page ? ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).map((r) => [...r.querySelectorAll('.mdc-data-table__cell')]) : [];
        return { done: rows.some((c) => c[headers.indexOf('Entity')] && ha.text(c[headers.indexOf('Entity')]) === ${JSON.stringify(listedAs)}) };
      }`,
      `Find ${name} in Entities`,
      15_000,
    );
    await capture(ctx, `Entities: ${name}`);
    const entityId = await entityIdNamed(ctx, name);
    return { listed: listed.satisfied, entityId, matches: entityId.split('.')[1]?.includes(slugify(name)) === true };
  },

  // Undo the rename the way a person would: the device name back in its
  // settings, then each entity ID back in the entity's settings.
  async renameBack(ctx: VerbContext, body?: { device?: string }): Promise<{ renamed: boolean; restored: boolean }> {
    const device = required(body?.device, 'device');
    const original = ctx.state.get(`original:${device}`) as { deviceId: string; entityIds: string[] } | undefined;
    if (!original) throw new Error(`"${device}" was not renamed by this scenario`);
    await goto(ctx, `/config/devices/device/${original.deviceId}`, 'Open the renamed device');
    await waitFor(ctx, target('ha-button', { text: 'Add to…', within: 'ha-config-device-page' }), 'Wait for the device page', 20_000);
    const renamed = await setDeviceName(ctx, device);
    const { current } = await read<{ current: string[] }>(
      ctx,
      `() => ({ current: Object.values(document.querySelector('home-assistant').hass.entities).filter((e) => e.device_id === ${JSON.stringify(original.deviceId)}).map((e) => e.entity_id) })`,
      'Read the entity IDs now',
    );
    let restored = true;
    for (const entityId of current.filter((id) => !original.entityIds.includes(id))) {
      // Pair each changed ID with the original of the same domain.
      const domain = entityId.split('.')[0];
      const candidates = original.entityIds.filter((id) => id.startsWith(`${domain}.`) && !current.includes(id));
      if (candidates.length !== 1) throw new Error(`cannot tell which original entity ID ${entityId} had`);
      restored = (await setEntityId(ctx, entityId, candidates[0])) && restored;
    }
    return { renamed, restored };
  },

  async originalIdsBack(ctx: VerbContext, body?: { device?: string }): Promise<{ restored: boolean }> {
    const device = required(body?.device, 'device');
    const original = ctx.state.get(`original:${device}`) as { deviceId: string; entityIds: string[] } | undefined;
    if (!original) throw new Error(`"${device}" was not renamed by this scenario`);
    const seen = await observe<{ done: boolean }>(
      ctx,
      '/api/states',
      `(states) => ({ done: ${JSON.stringify(original.entityIds)}.every((id) => states.some((s) => s.entity_id === id && s.attributes.friendly_name === ${JSON.stringify(device)})) })`,
      `Read ${device} in Home Assistant`,
    );
    return { restored: seen.satisfied };
  },
};

/** On the open device page: settings > Name > Update. */
async function setDeviceName(ctx: VerbContext, name: string): Promise<boolean> {
  const dialog = 'dialog-device-registry-detail';
  await press(ctx, target('ha-icon-button#edit-settings-button', { within: 'ha-config-device-page' }), 'Open the device settings');
  await type(ctx, await fieldLabeled(ctx, dialog, 'Name'), name, `Name it ${name}`);
  await press(ctx, target('ha-button', { text: 'Update', within: dialog }), 'Press Update');
  const closed = await dialogClosed(ctx, dialog);
  ctx.state.set('deviceName', name);
  return closed && (await present(ctx, target('*', { text: name, within: 'ha-config-device-page' }), 'Wait for the new name', 10_000));
}

/** Entity settings > Entity ID > Update. */
async function setEntityId(ctx: VerbContext, from: string, to: string): Promise<boolean> {
  await goto(ctx, `/config/entities?more-info-entity-id=${from}&more-info-view=settings`, `Open the settings of ${from}`);
  const update = target('ha-button', { text: 'Update', within: 'entity-registry-settings' });
  await waitFor(ctx, update, 'Wait for the entity settings');
  // The field holds the part after the domain; HA shows "light." beside it.
  await type(ctx, await fieldLabeled(ctx, 'entity-registry-settings-editor', 'Entity ID'), to.split('.')[1] ?? to, `Set the entity ID to ${to}`);
  await press(ctx, update, 'Press Update');
  await dialogClosed(ctx, 'ha-more-info-dialog');
  const seen = await observe<{ done: boolean }>(ctx, '/api/states', `(states) => ({ done: states.some((s) => s.entity_id === ${JSON.stringify(to)}) })`, `Wait for ${to}`);
  return seen.satisfied;
}

/** The entity ID of the one entity whose friendly name is exactly `name`. */
async function entityIdNamed(ctx: VerbContext, name: string): Promise<string> {
  const seen = await observe<{ done: boolean; id: string | null }>(
    ctx,
    '/api/states',
    `(states) => { const found = states.filter((s) => s.attributes.friendly_name === ${JSON.stringify(name)}); return { done: found.length === 1, id: found.length === 1 ? found[0].entity_id : null }; }`,
    `Find ${name} in Home Assistant`,
  );
  if (!seen.data?.id) throw new Error(`no single entity is called "${name}"`);
  return seen.data.id;
}

async function automationEntity(ctx: VerbContext, alias: string): Promise<string> {
  const seen = await observe<{ done: boolean; id: string | null }>(
    ctx,
    '/api/states',
    `(states) => { const s = states.find((x) => x.entity_id.startsWith('automation.') && x.attributes.friendly_name === ${JSON.stringify(alias)}); return { done: !!s, id: s ? s.entity_id : null }; }`,
    `Find the automation ${alias}`,
  );
  if (!seen.data?.id) throw new Error(`no automation is called "${alias}"`);
  return seen.data.id;
}

async function stateIs(ctx: VerbContext, entityId: string, state: string): Promise<boolean> {
  const seen = await observe<{ done: boolean }>(ctx, '/api/states', `(states) => ({ done: states.some((s) => s.entity_id === ${JSON.stringify(entityId)} && s.state === ${JSON.stringify(state)}) })`, `Check ${entityId} is ${state}`);
  return seen.satisfied;
}

export const verbsMeta = {
  haveGoneDevice: { title: 'A device that left the home' },
  disableDevice: { title: 'Disable a device' },
  markedDisabled: { title: 'Check the device is listed as disabled' },
  deleteDevice: { title: 'Delete a device' },
  deviceGone: { title: 'Check the device is gone' },
  noEntitiesLeft: { title: "Check the device's entities are gone" },
  openDevice: { title: 'Open a device' },
  pickOption: { title: "Pick an option with the device's select control" },
  reportsOption: { title: 'Read the option Home Assistant reports' },
  controlStillShown: { title: 'Check the control is still drawn' },
  automationWatching: { title: 'Save an automation that watches a sensor' },
  sensorAndRelated: { title: "Read the device's sensors and related items" },
  addToDashboard: { title: 'Add the device to a dashboard' },
  onDashboard: { title: 'Find the device on the dashboard' },
  searchForArea: { title: 'Search the devices list for an area' },
  deviceListed: { title: 'Look for the device in the devices list' },
  filterTo: { title: 'Filter the devices list' },
  awayAndBack: { title: 'Leave the devices list and come back' },
  stillFiltered: { title: 'Check the devices list kept its filters' },
  automationTurnsOn: { title: 'Save an automation that turns on a light' },
  renameDevice: { title: 'Rename a device' },
  automationStillTurnsOn: { title: 'Run the automation and watch the light' },
  recreateEntityIds: { title: 'Recreate the entity IDs' },
  entityIdFollows: { title: 'Check the entity ID follows the new name' },
  renameBack: { title: 'Rename the device back' },
  originalIdsBack: { title: 'Check the original entity IDs are back' },
};
