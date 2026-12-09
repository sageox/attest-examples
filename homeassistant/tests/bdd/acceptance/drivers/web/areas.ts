import type { VerbContext } from '@sageox/attest';

import { capture, drag, goto, observe, press, read, target, type, until, waitFor } from './home.js';
import {
  TEXT,
  TEXT_INPUT,
  createAutomationFromYaml,
  dialogClosed,
  fieldLabeled,
  performAction,
  pickFromOpenPicker,
  present,
  pressFound,
  remembered,
  required,
  slugify,
  unique,
} from './settings.js';

// Settings > Areas, labels & zones > Areas: rooms and floors. Every area and
// floor a scenario creates carries a per-run tag; each scenario moves its own
// demo devices, so concurrent scenarios never move each other's.

interface Place {
  [key: string]: string;
  name: string;
  /** HA derives an area or floor id from the name it was created with; renames keep it. */
  id: string;
}

function placeKey(kind: 'area' | 'floor', stepName: string): string {
  return `${kind}:${stepName}`;
}

function placeNamed(ctx: VerbContext, kind: 'area' | 'floor', stepName: string): Place {
  const place = ctx.state.get(placeKey(kind, stepName)) as Place | undefined;
  if (!place || typeof place !== 'object') throw new Error(`no ${kind} "${stepName}": an earlier step must create it`);
  return place;
}

/** An area an earlier step made or found, by the name the step gave it. */
export function areaNamed(ctx: VerbContext, stepName: string): { name: string; id: string } {
  return placeNamed(ctx, 'area', stepName);
}

/** Areas > Add > Create floor or Create area, then the name (and the floor, for an area). */
async function createPlace(ctx: VerbContext, kind: 'area' | 'floor', stepName: string, floor: Place | null): Promise<Place> {
  const place: Place = { name: unique(stepName), id: '' };
  place.id = slugify(place.name);
  ctx.state.set(placeKey(kind, stepName), place);
  const dialog = kind === 'area' ? 'dialog-area-registry-detail' : 'dialog-floor-registry-detail';
  await goto(ctx, '/config/areas/dashboard', 'Open Areas');
  await press(ctx, target('ha-button', { text: 'Add', within: 'ha-config-areas-dashboard' }), 'Press Add');
  await press(ctx, target('ha-dropdown-item', { text: kind === 'area' ? 'Create area' : 'Create floor' }), `Choose Create ${kind}`);
  await waitFor(ctx, target(TEXT_INPUT, { within: dialog }), `Wait for the ${kind} form`);
  await type(ctx, await fieldLabeled(ctx, dialog, 'Name'), place.name, `Name the ${kind}`);
  if (floor) {
    await press(ctx, target('ha-combo-box-item', { textIncludes: 'Floor', within: dialog }), 'Open the floor picker');
    if (!(await pickFromOpenPicker(ctx, floor.name, 'floor'))) throw new Error(`could not pick the floor ${floor.name}`);
  }
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: dialog }), 'Press Create');
  await dialogClosed(ctx, dialog);
  return place;
}

/** True once Home Assistant's registry (as the page knows it) lists `earlier` before `later`. */
async function registryOrder(ctx: VerbContext, registry: 'floors' | 'areas', earlier: string, later: string): Promise<boolean> {
  const seen = await until<{ done: boolean }>(
    ctx,
    `() => { const ids = Object.keys(document.querySelector('home-assistant').hass[${JSON.stringify(registry)}]); const a = ids.indexOf(${JSON.stringify(earlier)}); const b = ids.indexOf(${JSON.stringify(later)}); return { done: a >= 0 && b >= 0 && a < b }; }`,
    `Read the order of the ${registry}`,
    10_000,
  );
  return seen.satisfied;
}

/** Put a demo device in an area from the device's own settings. */
async function putDeviceInArea(ctx: VerbContext, device: string, area: Place): Promise<boolean> {
  const { id } = await read<{ id: string | null }>(
    ctx,
    `(ha) => {
      const hass = document.querySelector('home-assistant').hass;
      const match = Object.values(hass.devices).find((d) => (d.name_by_user || d.name) === ${JSON.stringify(device)});
      return { id: match ? match.id : null };
    }`,
    `Find the ${device} device`,
  );
  if (!id) throw new Error(`no device is called "${device}"`);
  await goto(ctx, `/config/devices/device/${id}`, `Open ${device}`);
  const edit = target('ha-icon-button#edit-settings-button', { within: 'ha-config-device-page' });
  await waitFor(ctx, edit, `Wait for ${device}`, 20_000);
  await press(ctx, edit, 'Open the device settings');
  await press(ctx, target('ha-combo-box-item', { textIncludes: 'Area', within: 'dialog-device-registry-detail' }), 'Open the area picker');
  if (!(await pickFromOpenPicker(ctx, area.name, 'area'))) throw new Error(`could not pick the area ${area.name}`);
  await press(ctx, target('ha-button', { text: 'Update', within: 'dialog-device-registry-detail' }), 'Press Update');
  await dialogClosed(ctx, 'dialog-device-registry-detail');
  return present(ctx, target('*', { textIncludes: area.name, within: 'ha-config-device-page' }), 'Wait for the area on the device page', 10_000);
}

/** The area a device is in, as the Devices list shows it after a fresh load. */
async function deviceAreaInList(ctx: VerbContext, device: string): Promise<string | null> {
  await goto(ctx, `/config/devices/dashboard?search=${encodeURIComponent(device)}`, 'Search Devices');
  await waitFor(ctx, target('.mdc-data-table__row', { textIncludes: device, within: 'ha-config-devices-dashboard' }), `Find ${device}`, 15_000);
  const { area } = await read<{ area: string | null }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('ha-config-devices-dashboard')[0];
      const headers = ha.deepAll('.mdc-data-table__header-cell', page).map((h) => ha.text(h));
      const row = ha.deepAll('.mdc-data-table__row', page).find((r) => ha.visible(r) && [...r.querySelectorAll('.mdc-data-table__cell')].some((c) => ha.text(c) === ${JSON.stringify(device)}));
      const cells = row ? [...row.querySelectorAll('.mdc-data-table__cell')] : [];
      const cell = cells[headers.indexOf('Area')];
      return { area: cell ? ha.text(cell) : null };
    }`,
    `Read the area of ${device}`,
  );
  await capture(ctx, 'Devices');
  return area;
}

/** A freshly loaded Areas list: which floor heading (if any) an area sits under. */
async function areaInList(ctx: VerbContext, name: string): Promise<{ listed: boolean; floor: string | null }> {
  await goto(ctx, '/config/areas/dashboard', 'Open Areas');
  await waitFor(ctx, target('ha-button', { text: 'Add', within: 'ha-config-areas-dashboard' }), 'Wait for Areas');
  const seen = await until<{ done: boolean; listed: boolean; floor: string | null }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('ha-config-areas-dashboard')[0];
      if (!page) return { done: false, listed: false, floor: null };
      const card = ha.deepAll('a', page).find((a) => ha.visible(a) && ha.text(a).split('\\n').map((l) => l.trim()).includes(${JSON.stringify(name)}));
      // Areas are drawn in one block per floor; the block's heading names the floor.
      let floor = null;
      for (let el = card; el; el = el.parentNode instanceof ShadowRoot ? el.parentNode.host : el.parentElement) {
        const heading = el.querySelector && el.querySelector(':scope > .header, :scope > h2, :scope > .floor .header');
        if (heading && ha.visible(heading)) { floor = ha.text(heading).split('\\n')[0].trim(); break; }
      }
      return { done: true, listed: !!card, floor };
    }`,
    'Read the Areas list',
    10_000,
  );
  await capture(ctx, 'Areas');
  return { listed: seen.data?.listed === true, floor: seen.data?.floor ?? null };
}

/** The area page's own menu (top right): Edit or Delete. */
async function areaMenu(ctx: VerbContext, item: 'edit' | 'delete', label: string): Promise<void> {
  await press(ctx, target('ha-dropdown[slot="toolbar-icon"] > ha-icon-button', { within: 'ha-config-area-page' }), 'Open the area menu');
  await press(ctx, target(`ha-dropdown-item[value="${item}"]`), label);
}

export const verbs = {
  async createFloor(ctx: VerbContext, body?: { name?: string }): Promise<{ created: boolean }> {
    const floor = await createPlace(ctx, 'floor', required(body?.name, 'floor name'), null);
    return { created: (await present(ctx, target('*', { textIncludes: floor.name, within: 'ha-config-areas-dashboard' }), 'Find the floor', 10_000)) };
  },

  async createAreaOnFloor(ctx: VerbContext, body?: { name?: string; floor?: string }): Promise<{ created: boolean }> {
    const floor = placeNamed(ctx, 'floor', required(body?.floor, 'floor'));
    const area = await createPlace(ctx, 'area', required(body?.name, 'area name'), floor);
    return { created: (await areaInList(ctx, area.name)).listed };
  },

  async putDevice(ctx: VerbContext, body?: { device?: string; area?: string }): Promise<{ moved: boolean }> {
    const area = placeNamed(ctx, 'area', required(body?.area, 'area'));
    return { moved: await putDeviceInArea(ctx, required(body?.device, 'device'), area) };
  },

  // Given: the named devices in an area. A built-in area (Kitchen, Bedroom,
  // Living Room) is used as it is; any other name becomes a fresh area of this
  // scenario's own, with a per-run tag.
  async devicesInArea(ctx: VerbContext, body?: { first?: string; second?: string; area?: string }): Promise<{ ready: boolean }> {
    const stepName = required(body?.area, 'area');
    const { existing } = await read<{ existing: string | null }>(
      ctx,
      `() => { const hass = document.querySelector('home-assistant').hass; const a = Object.values(hass.areas).find((x) => x.name === ${JSON.stringify(stepName)}); return { existing: a ? a.area_id : null }; }`,
      `Look for an area called ${stepName}`,
    );
    let area: Place;
    if (existing) {
      area = { name: stepName, id: existing };
      ctx.state.set(placeKey('area', stepName), area);
    } else {
      area = await createPlace(ctx, 'area', stepName, null);
    }
    const devices = [body?.first, body?.second].filter((d): d is string => !!d);
    ctx.state.set(`devicesIn:${stepName}`, devices);
    let ready = true;
    for (const device of devices) ready = (await putDeviceInArea(ctx, device, area)) && ready;
    return { ready };
  },

  async areaOnFloorListed(ctx: VerbContext, body?: { area?: string; floor?: string }): Promise<{ listed: boolean; floor: string | null; onFloor: boolean }> {
    const area = placeNamed(ctx, 'area', required(body?.area, 'area'));
    const floor = placeNamed(ctx, 'floor', required(body?.floor, 'floor'));
    const seen = await areaInList(ctx, area.name);
    return { ...seen, onFloor: seen.floor === floor.name };
  },

  async deviceInAreaListed(ctx: VerbContext, body?: { device?: string; area?: string }): Promise<{ area: string | null; matches: boolean }> {
    const area = placeNamed(ctx, 'area', required(body?.area, 'area'));
    const shown = await deviceAreaInList(ctx, required(body?.device, 'device'));
    return { area: shown, matches: shown === area.name };
  },

  async deviceWithoutArea(ctx: VerbContext, body?: { device?: string }): Promise<{ area: string | null; listed: boolean; noArea: boolean }> {
    const shown = await deviceAreaInList(ctx, required(body?.device, 'device'));
    return { area: shown, listed: shown !== null, noArea: shown !== null && (shown === '' || shown === '—') };
  },

  // Acting on a whole floor is what Settings > Tools > Actions is for.
  async turnOffFloorLights(ctx: VerbContext, body?: { floor?: string }): Promise<{ performed: boolean }> {
    const floor = placeNamed(ctx, 'floor', required(body?.floor, 'floor'));
    const { performed } = await performAction(ctx, ['action: light.turn_off', 'target:', `  floor_id: ${floor.id}`, ''].join('\n'), 'Turn off the lights on the floor');
    return { performed };
  },

  async openArea(ctx: VerbContext, body?: { area?: string }): Promise<{ opened: boolean }> {
    const area = placeNamed(ctx, 'area', required(body?.area, 'area'));
    await goto(ctx, '/config/areas/dashboard', 'Open Areas');
    const card = target('a', { textIncludes: area.name, within: 'ha-config-areas-dashboard' });
    await waitFor(ctx, card, `Find ${area.name}`, 15_000);
    await press(ctx, card, `Open ${area.name}`);
    const opened = await present(ctx, target('*', { textIncludes: area.name, within: 'ha-config-area-page' }), 'Wait for the area page', 15_000);
    return { opened };
  },

  // What the area page lists: its devices, and their entities.
  async areaPageShows(ctx: VerbContext, body?: { first?: string; second?: string; area?: string }): Promise<{ text: string; devices: boolean; entities: boolean }> {
    const put = ctx.state.get(`devicesIn:${body?.area ?? ''}`);
    const names = body?.first && body?.second ? [body.first, body.second] : Array.isArray(put) ? put.map(String) : [];
    if (names.length === 0) throw new Error('no devices named for the area page');
    const entities = await observe<{ done: boolean; names: string[] }>(
      ctx,
      '/api/states',
      `(states) => ({ done: true, names: states.filter((s) => ${JSON.stringify(names)}.some((n) => (s.attributes.friendly_name || '').startsWith(n))).map((s) => s.attributes.friendly_name) })`,
      'Read the entities of those devices',
    );
    const { text } = await read<{ text: string }>(
      ctx,
      `(ha) => { const page = ha.deepAll('ha-config-area-page')[0]; return { text: page ? (${TEXT})(page) : '' }; }`,
      'Read the area page',
    );
    await capture(ctx, 'The area page');
    const entityNames = entities.data?.names ?? [];
    return {
      text: text.slice(0, 600),
      devices: names.every((n) => text.includes(n)),
      entities: entityNames.length >= names.length && entityNames.every((n) => text.includes(n)),
    };
  },

  // Every entity of the devices, as the Entities list shows it: in the area.
  async entitiesInArea(ctx: VerbContext, body?: { area?: string }): Promise<{ rows: string[]; allInArea: boolean }> {
    const area = placeNamed(ctx, 'area', required(body?.area, 'area'));
    const put = ctx.state.get(`devicesIn:${body?.area ?? ''}`);
    const devices = Array.isArray(put) ? put.map(String) : [];
    if (devices.length === 0) throw new Error('no devices were put in the area');
    const rows: string[] = [];
    let allInArea = true;
    for (const device of devices) {
      await goto(ctx, `/config/entities?search=${encodeURIComponent(device)}`, `Search Entities for ${device}`);
      await waitFor(ctx, target('.mdc-data-table__row', { textIncludes: device, within: 'ha-config-entities' }), `Find the entities of ${device}`, 15_000);
      const seen = await read<{ rows: { entity: string; area: string }[] }>(
        ctx,
        `(ha) => {
          const page = ha.deepAll('ha-config-entities')[0];
          const headers = ha.deepAll('.mdc-data-table__header-cell', page).map((h) => ha.text(h));
          const at = (cells, title) => cells[headers.indexOf(title)];
          const rows = ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).map((r) => [...r.querySelectorAll('.mdc-data-table__cell')])
            .filter((cells) => at(cells, 'Device') && ha.text(at(cells, 'Device')) === ${JSON.stringify(device)})
            .map((cells) => ({ entity: ha.text(at(cells, 'Entity')), area: ha.text(at(cells, 'Area')) }));
          return { rows };
        }`,
        `Read the entities of ${device}`,
      );
      await capture(ctx, `Entities of ${device}`);
      if (seen.rows.length === 0) allInArea = false;
      for (const row of seen.rows) {
        rows.push(`${device} / ${row.entity}: ${row.area}`);
        if (row.area !== area.name) allInArea = false;
      }
    }
    return { rows, allInArea };
  },

  async renameArea(ctx: VerbContext, body?: { old?: string; new?: string }): Promise<{ renamed: boolean }> {
    const oldStep = required(body?.old, 'area');
    const newStep = required(body?.new, 'new area name');
    const area = placeNamed(ctx, 'area', oldStep);
    const name = `${newStep} ${area.name.split(' ').pop()}`;
    await verbs.openArea(ctx, { area: oldStep });
    await areaMenu(ctx, 'edit', 'Choose Edit');
    const field = target(TEXT_INPUT, { within: 'dialog-area-registry-detail' });
    await waitFor(ctx, field, 'Wait for the area form');
    await type(ctx, field, name, 'Type the new name');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-area-registry-detail' }), 'Press Update');
    await dialogClosed(ctx, 'dialog-area-registry-detail');
    ctx.state.set(placeKey('area', newStep), { name, id: area.id });
    ctx.state.set(`devicesIn:${newStep}`, ctx.state.get(`devicesIn:${oldStep}`) ?? []);
    return { renamed: (await areaInList(ctx, name)).listed };
  },

  async deleteArea(ctx: VerbContext, body?: { area?: string }): Promise<{ confirmed: boolean }> {
    await verbs.openArea(ctx, { area: required(body?.area, 'area') });
    await areaMenu(ctx, 'delete', 'Choose Delete');
    const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
    const confirmed = await present(ctx, confirm, 'Wait for the delete confirmation', 5_000);
    if (confirmed) await press(ctx, confirm, 'Confirm Delete');
    await dialogClosed(ctx, 'dialog-box');
    return { confirmed };
  },

  async areaGone(ctx: VerbContext, body?: { area?: string }): Promise<{ absent: boolean }> {
    const area = placeNamed(ctx, 'area', required(body?.area, 'area'));
    return { absent: !(await areaInList(ctx, area.name)).listed };
  },

  // An automation that turns on the lights in an area, saved from YAML; it
  // targets the area itself, so a rename must not break it.
  async automationLightsArea(ctx: VerbContext, body?: { name?: string; area?: string }): Promise<{ saved: boolean }> {
    const stepName = required(body?.name, 'automation name');
    const area = placeNamed(ctx, 'area', required(body?.area, 'area'));
    const alias = unique(stepName);
    ctx.state.set(`automation:${stepName}`, alias);
    const { saved } = await createAutomationFromYaml(
      ctx,
      [`alias: "${alias}"`, 'triggers: []', 'conditions: []', 'actions:', '  - action: light.turn_on', '    target:', `      area_id: ${area.id}`, 'mode: single', ''].join('\n'),
    );
    return { saved };
  },

  // Run the automation (Settings > Tools > Actions: automation.trigger) after
  // switching the area's lights off, and read whether they came on.
  async automationStillLights(ctx: VerbContext, body?: { name?: string; light?: string; area?: string }): Promise<{ off: boolean; ran: boolean; on: boolean }> {
    const alias = remembered(ctx, `automation:${required(body?.name, 'automation name')}`, 'automation');
    const put = ctx.state.get(`devicesIn:${body?.area ?? ''}`);
    const light = body?.light ?? (Array.isArray(put) && put.length ? String(put[0]) : required(undefined, 'light in the area'));
    const lightId = await entityNamed(ctx, light);
    const switchedOff = await performAction(ctx, ['action: light.turn_off', 'target:', `  entity_id: ${lightId}`, ''].join('\n'), `Switch the ${light} off first`);
    const off = await stateIs(ctx, lightId, 'off');
    const automationId = await automationEntity(ctx, alias);
    const run = await performAction(ctx, ['action: automation.trigger', 'target:', `  entity_id: ${automationId}`, ''].join('\n'), 'Run the automation');
    const on = await stateIs(ctx, lightId, 'on');
    return { off: switchedOff.performed && off, ran: run.performed, on };
  },

  // --- Order of floors and areas ----------------------------------------------
  //
  // The order is global and Save writes the whole list, so the scenario runs
  // alone (@restart). It reorders only floors and areas it made itself.

  // Two floors, each with a room of its own so the Overview draws them.
  async floorsInOrder(ctx: VerbContext, body?: { first?: string; second?: string; earlier?: string }): Promise<{ inOrder: boolean }> {
    const first = await createPlace(ctx, 'floor', required(body?.first, 'first floor'), null);
    await createPlace(ctx, 'area', `${required(body?.first, 'first floor')} room`, first);
    const second = await createPlace(ctx, 'floor', required(body?.second, 'second floor'), null);
    await createPlace(ctx, 'area', `${required(body?.second, 'second floor')} room`, second);
    const earlier = placeNamed(ctx, 'floor', required(body?.earlier, 'floor listed first'));
    const later = earlier.id === first.id ? second : first;
    return { inOrder: await registryOrder(ctx, 'floors', earlier.id, later.id) };
  },

  async areasInOrder(ctx: VerbContext, body?: { first?: string; second?: string; earlier?: string }): Promise<{ inOrder: boolean }> {
    const first = await createPlace(ctx, 'area', required(body?.first, 'first area'), null);
    const second = await createPlace(ctx, 'area', required(body?.second, 'second area'), null);
    const earlier = placeNamed(ctx, 'area', required(body?.earlier, 'area listed first'));
    const later = earlier.id === first.id ? second : first;
    return { inOrder: await registryOrder(ctx, 'areas', earlier.id, later.id) };
  },

  // Areas > a group's menu > Reorder, then drag the one by its handle onto
  // the top of the other (a sortable list puts it before), then Save.
  async moveAbove(ctx: VerbContext, body?: { kind?: string; moved?: string; other?: string }): Promise<{ saved: boolean; inOrder: boolean }> {
    const kind = required(body?.kind, 'kind') === 'floor' ? 'floor' : 'area';
    const moved = placeNamed(ctx, kind, required(body?.moved, `${kind} to move`));
    const other = placeNamed(ctx, kind, required(body?.other, `other ${kind}`));
    const dialog = 'dialog-areas-floors-order';
    await goto(ctx, '/config/areas/dashboard', 'Open Areas');
    await waitFor(ctx, target('ha-button', { text: 'Add', within: 'ha-config-areas-dashboard' }), 'Wait for Areas', 20_000);
    await pressFound(ctx, `(ha) => { const page = ha.deepAll('ha-config-areas-dashboard')[0]; return page ? ha.deepAll('.header ha-dropdown > ha-icon-button', page).find(ha.visible) ?? null : null; }`, 'Open a group menu');
    await press(ctx, target('ha-dropdown-item[value="reorder"]'), 'Choose Reorder');
    await waitFor(ctx, target('ha-button[slot="primaryAction"]', { within: dialog }), 'Wait for the reorder menu', 15_000);
    // Mark the handle to grab and the row to drop on; both are this run's own.
    const { marked } = await read<{ marked: boolean }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll(${JSON.stringify(dialog)})[0];
        if (!dialog) return { marked: false };
        const rowOf = (name) => ${kind === 'floor'
          ? `ha.deepAll('.floor', dialog).find((f) => { const n = f.querySelector('.floor-name'); return !!n && n.textContent.trim() === name; })`
          : `ha.deepAll('ha-list-item-base', dialog).find((i) => ha.text(i) === name)`};
        const movedRow = rowOf(${JSON.stringify(moved.name)});
        const otherRow = rowOf(${JSON.stringify(other.name)});
        const handle = movedRow ? movedRow.querySelector(${JSON.stringify(kind === 'floor' ? '.floor-handle' : '.area-handle')}) : null;
        if (!handle || !otherRow) return { marked: false };
        handle.setAttribute('data-attest-drag', 'grab');
        otherRow.setAttribute('data-attest-drag', 'drop');
        return { marked: true };
      }`,
      `Find ${moved.name} and ${other.name}`,
    );
    if (!marked) throw new Error(`the reorder menu does not show both ${moved.name} and ${other.name}`);
    await drag(ctx, target('[data-attest-drag="grab"]'), target('[data-attest-drag="drop"]'), `Drag ${moved.name} above ${other.name}`, { at: { x: 0.5, y: 0.15 } });
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: dialog }), 'Press Save');
    const saved = await dialogClosed(ctx, dialog);
    return { saved, inOrder: await registryOrder(ctx, kind === 'floor' ? 'floors' : 'areas', moved.id, other.id) };
  },

  // The Overview draws a section per floor (its heading) and area cards in
  // the saved order. `how` is "after-reload" to read the page already showing.
  async overviewOrder(ctx: VerbContext, body?: { kind?: string; first?: string; second?: string; how?: string }): Promise<{ firstAt: number; secondAt: number; inOrder: boolean }> {
    const kind = required(body?.kind, 'kind') === 'floor' ? 'floor' : 'area';
    const first = placeNamed(ctx, kind, required(body?.first, `first ${kind}`)).name;
    const second = placeNamed(ctx, kind, required(body?.second, `second ${kind}`)).name;
    if (body?.how !== 'after-reload') await goto(ctx, '/home', 'Open the Overview');
    const cards = kind === 'floor' ? 'hui-heading-card' : 'hui-area-card';
    const seen = await until<{ done: boolean; firstAt: number; secondAt: number }>(
      ctx,
      `(ha) => {
        const text = ${TEXT};
        const names = ha.deepAll(${JSON.stringify(cards)}).filter(ha.visible).map((c) => text(c));
        const at = (name) => names.findIndex((n) => n === name || n.startsWith(name + ' '));
        const firstAt = at(${JSON.stringify(first)});
        const secondAt = at(${JSON.stringify(second)});
        return { done: firstAt >= 0 && secondAt >= 0 && firstAt < secondAt, firstAt, secondAt };
      }`,
      `Read the order of ${first} and ${second} on the Overview`,
      15_000,
    );
    await capture(ctx, 'The Overview');
    const d = seen.data;
    return { firstAt: d?.firstAt ?? -1, secondAt: d?.secondAt ?? -1, inOrder: seen.satisfied };
  },
};

async function entityNamed(ctx: VerbContext, name: string): Promise<string> {
  const seen = await observe<{ done: boolean; id: string | null }>(
    ctx,
    '/api/states',
    `(states) => { const m = states.filter((s) => s.attributes.friendly_name === ${JSON.stringify(name)}); return { done: m.length === 1, id: m.length === 1 ? m[0].entity_id : null }; }`,
    `Find "${name}"`,
  );
  if (!seen.data?.id) throw new Error(`no single entity is called "${name}"`);
  return seen.data.id;
}

async function automationEntity(ctx: VerbContext, alias: string): Promise<string> {
  const seen = await observe<{ done: boolean; id: string | null }>(
    ctx,
    '/api/states',
    `(states) => { const m = states.find((s) => s.entity_id.startsWith('automation.') && s.attributes.friendly_name === ${JSON.stringify(alias)}); return { done: !!m, id: m ? m.entity_id : null }; }`,
    `Find the automation "${alias}"`,
  );
  if (!seen.data?.id) throw new Error(`no automation is called "${alias}"`);
  return seen.data.id;
}

async function stateIs(ctx: VerbContext, entityId: string, state: string): Promise<boolean> {
  const seen = await observe<{ done: boolean }>(
    ctx,
    '/api/states',
    `(states) => { const s = states.find((x) => x.entity_id === ${JSON.stringify(entityId)}); return { done: !!s && s.state === ${JSON.stringify(state)} }; }`,
    `Wait for ${entityId} to be ${state}`,
  );
  return seen.satisfied;
}

export const verbsMeta = {
  createFloor: { title: 'Create a floor' },
  createAreaOnFloor: { title: 'Create an area on a floor' },
  putDevice: { title: 'Put a device in an area' },
  devicesInArea: { title: 'Put devices in an area' },
  areaOnFloorListed: { title: 'Find the area under its floor' },
  deviceInAreaListed: { title: "Read the device's area in Devices" },
  deviceWithoutArea: { title: 'Check the device has no area' },
  turnOffFloorLights: { title: 'Turn off the lights on a floor' },
  openArea: { title: 'Open an area' },
  areaPageShows: { title: 'Read the area page' },
  entitiesInArea: { title: "Read the area of the devices' entities" },
  renameArea: { title: 'Rename an area' },
  deleteArea: { title: 'Delete an area' },
  areaGone: { title: 'Check the area is gone' },
  automationLightsArea: { title: 'Save an automation for the area' },
  automationStillLights: { title: 'Run the automation and watch the light' },
  floorsInOrder: { title: 'Create two floors in order' },
  areasInOrder: { title: 'Create two areas in order' },
  moveAbove: { title: 'Reorder in the reorder menu' },
  overviewOrder: { title: 'Read the order on the Overview' },
};
