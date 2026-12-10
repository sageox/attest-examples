import type { JsonObject, VerbContext } from '@sageox/attest';

import { verbs as entityVerbs } from './entities.js';
import { createLabel, labelEntity, labelNamed } from './labels.js';
import { capture, goto, press, read, target, type, until, waitFor } from './home.js';
import { editorMenu } from './scripts.js';
import { createAutomation, createScript, entityNamed, setDevices } from './script-flow.js';
import { TEXT, TEXT_INPUT, dialogClosed, fieldLabeled, performAction, pickFromOpenPicker, present, pressFound, slugify, unique } from './settings.js';

// How an owner organizes a home (floors, areas, categories, labels) and what
// an action aimed at one of those groupings reaches. Everything a scenario
// creates carries a per-run tag, and each scenario moves only the demo
// devices it names.

interface Place extends JsonObject {
  name: string;
  id: string;
}

function need(verb: string, body: Record<string, unknown> | undefined, ...keys: string[]): Record<string, string> {
  for (const key of keys) {
    if (body?.[key] === undefined || body[key] === '') throw new Error(`${verb} needs ${keys.join(', ')}`);
  }
  return body as Record<string, string>;
}

function place(ctx: VerbContext, kind: 'area' | 'floor', base: string): Place {
  const found = ctx.state.get(`${kind}:${base}`) as Place | undefined;
  if (!found) throw new Error(`No ${kind} "${base}" was made in this scenario: an earlier step must create it`);
  return found;
}

/** Areas > Add > Create floor or Create area, then the name (and the floor, for an area). */
async function createPlace(ctx: VerbContext, kind: 'area' | 'floor', base: string, floor: Place | null): Promise<Place> {
  const made: Place = { name: unique(base), id: '' };
  made.id = slugify(made.name);
  ctx.state.set(`${kind}:${base}`, made);
  const dialog = kind === 'area' ? 'dialog-area-registry-detail' : 'dialog-floor-registry-detail';
  await goto(ctx, '/config/areas/dashboard', 'Open Areas');
  await press(ctx, target('ha-button', { text: 'Add', within: 'ha-config-areas-dashboard' }), 'Press Add');
  await press(ctx, target('ha-dropdown-item', { text: kind === 'area' ? 'Create area' : 'Create floor' }), `Choose Create ${kind}`);
  await waitFor(ctx, target(TEXT_INPUT, { within: dialog }), `Wait for the ${kind} form`);
  await type(ctx, await fieldLabeled(ctx, dialog, 'Name'), made.name, `Name the ${kind}`);
  if (floor) {
    await press(ctx, target('ha-combo-box-item', { textIncludes: 'Floor', within: dialog }), 'Open the floor picker');
    if (!(await pickFromOpenPicker(ctx, floor.name, 'floor'))) throw new Error(`could not pick the floor ${floor.name}`);
  }
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: dialog }), 'Press Create');
  await dialogClosed(ctx, dialog);
  return made;
}

/** The registry id of the device a person knows by this name. */
async function deviceId(ctx: VerbContext, device: string): Promise<string> {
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
  return id;
}

/** Open a device's settings dialog from its own page. */
async function openDeviceSettings(ctx: VerbContext, device: string): Promise<void> {
  await goto(ctx, `/config/devices/device/${await deviceId(ctx, device)}`, `Open ${device}`);
  const edit = target('ha-icon-button#edit-settings-button', { within: 'ha-config-device-page' });
  await waitFor(ctx, edit, `Wait for ${device}`, 20_000);
  await press(ctx, edit, 'Open the device settings');
  await waitFor(ctx, target('ha-button', { text: 'Update', within: 'dialog-device-registry-detail' }), 'Wait for the device settings');
}

/** Put a demo device in an area from the device's own settings. */
async function putDeviceInArea(ctx: VerbContext, device: string, area: Place): Promise<boolean> {
  await openDeviceSettings(ctx, device);
  await press(ctx, target('ha-combo-box-item', { textIncludes: 'Area', within: 'dialog-device-registry-detail' }), 'Open the area picker');
  if (!(await pickFromOpenPicker(ctx, area.name, 'area'))) throw new Error(`could not pick the area ${area.name}`);
  await press(ctx, target('ha-button', { text: 'Update', within: 'dialog-device-registry-detail' }), 'Press Update');
  await dialogClosed(ctx, 'dialog-device-registry-detail');
  return present(ctx, target('*', { textIncludes: area.name, within: 'ha-config-device-page' }), 'Wait for the area on the device page', 10_000);
}

/** The area names Home Assistant's registry holds a device's lights in (read from the frontend). */
async function floorOf(ctx: VerbContext, areaId: string): Promise<string | null> {
  const seen = await until<{ done: boolean; floor: string | null }>(
    ctx,
    `() => { const a = document.querySelector('home-assistant').hass.areas[${JSON.stringify(areaId)}]; return { done: !!a, floor: a ? a.floor_id : null }; }`,
    `Read the floor of ${areaId}`,
    10_000,
  );
  return seen.data?.floor ?? null;
}

const names = (list: string) => list.split(',').map((name) => name.trim()).filter(Boolean);

export const verbs = {
  // --- Area targets ---------------------------------------------------------

  // An area holding two lights, one of them hidden from dashboards.
  async areaWithHiddenLight(ctx: VerbContext, body?: { area?: string; light?: string; hidden_light?: string }): Promise<{ ready: boolean; hidden: boolean }> {
    const { area, light, hidden_light: hiddenLight } = need('areaWithHiddenLight', body, 'area', 'light', 'hidden_light');
    const made = await createPlace(ctx, 'area', area, null);
    const first = await putDeviceInArea(ctx, light, made);
    const second = await putDeviceInArea(ctx, hiddenLight, made);
    // A leftover from an earlier run may already have it hidden; what matters
    // is that the registry says hidden now.
    await entityVerbs.hide(ctx, { entity: hiddenLight });
    const entityId = await entityNamed(ctx, hiddenLight);
    const seen = await until<{ hidden: boolean }>(
      ctx,
      `() => { const e = document.querySelector('home-assistant').hass.entities[${JSON.stringify(entityId)}]; return { done: !!e && !!e.hidden, hidden: !!e && !!e.hidden }; }`,
      `Check ${hiddenLight} is hidden`,
      10_000,
    );
    return { ready: first && second, hidden: seen.satisfied };
  },

  // Puts a hidden entity back, so the shared instance is left as found.
  async showAgain(ctx: VerbContext, body?: { entity?: string }): Promise<{ visible: boolean }> {
    return entityVerbs.show(ctx, { entity: need('showAgain', body, 'entity').entity });
  },

  async switchedOn(ctx: VerbContext, body?: { devices?: string }): Promise<{ on: boolean }> {
    return { on: await setDevices(ctx, names(need('switchedOn', body, 'devices').devices), true) };
  },

  async switchedOff(ctx: VerbContext, body?: { devices?: string }): Promise<{ off: boolean }> {
    return { off: await setDevices(ctx, names(need('switchedOff', body, 'devices').devices), false) };
  },

  async saveAreaAutomation(ctx: VerbContext, body?: { automation?: string; area?: string }): Promise<{ saved: boolean }> {
    const { automation, area } = need('saveAreaAutomation', body, 'automation', 'area');
    const { id } = place(ctx, 'area', area);
    await createAutomation(ctx, automation, () => ['triggers: []', 'conditions: []', 'actions:', '  - action: light.turn_off', '    target:', `      area_id: ${id}`, 'mode: single']);
    return { saved: true };
  },

  async putInArea(ctx: VerbContext, body?: { device?: string; area?: string }): Promise<{ moved: boolean }> {
    const { device, area } = need('putInArea', body, 'device', 'area');
    return { moved: await putDeviceInArea(ctx, device, place(ctx, 'area', area)) };
  },

  // --- Floors -----------------------------------------------------------------

  // A floor with two areas; one device sits in the first area.
  async floorWithAreas(ctx: VerbContext, body?: { floor?: string; first_area?: string; second_area?: string; light?: string }): Promise<{ ready: boolean }> {
    const { floor, first_area: first, second_area: second, light } = need('floorWithAreas', body, 'floor', 'first_area', 'second_area', 'light');
    const made = await createPlace(ctx, 'floor', floor, null);
    const firstArea = await createPlace(ctx, 'area', first, made);
    await createPlace(ctx, 'area', second, made);
    return { ready: await putDeviceInArea(ctx, light, firstArea) };
  },

  async saveFloorAutomation(ctx: VerbContext, body?: { automation?: string; floor?: string }): Promise<{ saved: boolean }> {
    const { automation, floor } = need('saveFloorAutomation', body, 'automation', 'floor');
    const { id } = place(ctx, 'floor', floor);
    await createAutomation(ctx, automation, () => ['triggers: []', 'conditions: []', 'actions:', '  - action: light.turn_on', '    target:', `      floor_id: ${id}`, 'mode: single']);
    return { saved: true };
  },

  async deleteFloor(ctx: VerbContext, body?: { floor?: string }): Promise<{ deleted: boolean }> {
    const floor = place(ctx, 'floor', need('deleteFloor', body, 'floor').floor);
    await goto(ctx, '/config/areas/dashboard', 'Open Areas');
    await waitFor(ctx, target('ha-button', { text: 'Add', within: 'ha-config-areas-dashboard' }), 'Wait for Areas', 20_000);
    await pressFound(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-config-areas-dashboard')[0];
        const header = page ? ha.deepAll('.header', page).find((h) => ha.visible(h) && ha.text(h).includes(${JSON.stringify(floor.name)})) : null;
        return header ? header.querySelector('ha-dropdown > ha-icon-button') : null;
      }`,
      `Open the menu of ${floor.name}`,
    );
    await capture(ctx, 'The floor menu');
    await press(ctx, target('ha-dropdown-item', { textIncludes: 'Delete' }), 'Choose Delete');
    const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
    if (await present(ctx, confirm, 'Wait for the delete confirmation', 5_000)) await press(ctx, confirm, 'Confirm Delete');
    await dialogClosed(ctx, 'dialog-box');
    const gone = await until<{ done: boolean }>(
      ctx,
      `() => ({ done: !document.querySelector('home-assistant').hass.floors[${JSON.stringify(floor.id)}] })`,
      `Wait for ${floor.name} to leave the registry`,
      10_000,
    );
    return { deleted: gone.satisfied };
  },

  // Both areas still exist and neither sits on a floor any more.
  async areasKeptWithoutFloor(ctx: VerbContext, body?: { first_area?: string; second_area?: string }): Promise<{ keptBoth: boolean; unassigned: boolean; listed: string }> {
    const { first_area: first, second_area: second } = need('areasKeptWithoutFloor', body, 'first_area', 'second_area');
    const areas = [place(ctx, 'area', first), place(ctx, 'area', second)];
    const floors = await Promise.all(areas.map((area) => floorOf(ctx, area.id)));
    await goto(ctx, '/config/areas/dashboard', 'Open Areas');
    await waitFor(ctx, target('ha-button', { text: 'Add', within: 'ha-config-areas-dashboard' }), 'Wait for Areas', 20_000);
    const seen = await until<{ done: boolean; listed: boolean[] }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-config-areas-dashboard')[0];
        const links = page ? ha.deepAll('a', page).filter(ha.visible).map((a) => ha.text(a)) : [];
        const listed = ${JSON.stringify(areas.map((a) => a.name))}.map((name) => links.some((l) => l.split('\\n').map((x) => x.trim()).includes(name)));
        return { done: listed.every(Boolean), listed };
      }`,
      'Read the Areas list',
      10_000,
    );
    await capture(ctx, 'Areas');
    return { keptBoth: seen.satisfied, unassigned: floors.every((f) => f === null), listed: JSON.stringify(seen.data?.listed ?? []) };
  },

  // --- Categories ---------------------------------------------------------------

  // An automation filed under a category the owner makes on the spot.
  async automationInNewCategory(ctx: VerbContext, body?: { automation?: string; category?: string }): Promise<{ filed: boolean }> {
    const { automation, category } = need('automationInNewCategory', body, 'automation', 'category');
    const record = await createAutomation(ctx, automation, () => ['triggers: []', 'conditions: []', 'actions: []', 'mode: single']);
    const named = unique(category);
    ctx.state.set(`category:${category}`, named);
    await goto(ctx, `/config/automation/edit/${record.id}`, `Open ${record.name}`);
    await waitFor(ctx, target('ha-button', { text: 'Add trigger', within: 'ha-automation-editor' }), 'Wait for the automation editor');
    await assignNewCategory(ctx, 'ha-automation-editor', named);
    return { filed: true };
  },

  async plainScript(ctx: VerbContext, body?: { script?: string }): Promise<{ saved: boolean }> {
    await createScript(ctx, need('plainScript', body, 'script').script, () => ['sequence: []', 'mode: single']);
    return { saved: true };
  },

  // The script is filed under a category with the same name as one on Automations.
  async scriptInSameCategory(ctx: VerbContext, body?: { script?: string; category?: string }): Promise<{ filed: boolean }> {
    const { script, category } = need('scriptInSameCategory', body, 'script', 'category');
    const named = ctx.state.get(`category:${category}`) as string | undefined;
    if (!named) throw new Error(`No category "${category}" was made in this scenario`);
    const record = ctx.state.get(`script:${script}`) as { name: string; id: string } | undefined;
    if (!record) throw new Error(`No script "${script}" was made in this scenario`);
    await goto(ctx, `/config/script/edit/${record.id}`, `Open ${record.name}`);
    await waitFor(ctx, target('ha-button', { text: 'Add action', within: 'ha-script-editor' }), 'Wait for the script editor');
    await assignNewCategory(ctx, 'ha-script-editor', named);
    return { filed: true };
  },

  // What the filter pane's Categories section offers on a list page.
  async categoriesOffered(ctx: VerbContext, body?: { list?: string; category?: string; expect?: string }): Promise<{ sectionRead: boolean; offered: boolean; shown: string }> {
    const { list, category, expect } = need('categoriesOffered', body, 'list', 'category', 'expect');
    const named = ctx.state.get(`category:${category}`) as string | undefined;
    if (!named) throw new Error(`No category "${category}" was made in this scenario`);
    const page = list === 'Scripts' ? { path: '/config/script/dashboard', tag: 'ha-script-picker' } : { path: '/config/automation/dashboard', tag: 'ha-automation-picker' };
    await goto(ctx, page.path, `Open ${list}`);
    await openCategories(ctx, page.tag, list);
    const seen = await until<{ done: boolean; items: string[] }>(
      ctx,
      `(ha) => {
        const section = ha.deepAll('ha-filter-categories')[0];
        const items = section ? ha.deepAll('ha-list-item-option', section).filter(ha.visible).map(ha.text) : [];
        // the section is read once it has drawn its list, or says there is nothing in it
        const drawn = !!section && (items.length > 0 || ha.deepAll('ha-expansion-panel', section).some((panel) => panel.expanded === true));
        const listed = items.includes(${JSON.stringify(named)});
        return { done: drawn && listed === ${expect === 'offers'} , items };
      }`,
      `Read the categories ${list} offers`,
      8_000,
    );
    await capture(ctx, `Categories on ${list}`);
    const items = seen.data?.items ?? [];
    return { sectionRead: seen.satisfied, offered: items.includes(named), shown: items.join(' | ') };
  },

  // Deletes the category from the Automations filter pane.
  async deleteAutomationCategory(ctx: VerbContext, body?: { category?: string }): Promise<{ deleted: boolean }> {
    const named = ctx.state.get(`category:${need('deleteAutomationCategory', body, 'category').category}`) as string;
    await goto(ctx, '/config/automation/dashboard', 'Open Automations');
    await openCategories(ctx, 'ha-automation-picker', 'Automations');
    await waitFor(ctx, target('ha-list-item-option', { text: named, within: 'ha-filter-categories' }), `Wait for ${named}`);
    await pressFound(
      ctx,
      `(ha) => {
        const section = ha.deepAll('ha-filter-categories')[0];
        const item = section ? ha.deepAll('ha-list-item-option', section).find((i) => ha.visible(i) && ha.text(i) === ${JSON.stringify(named)}) : null;
        return item ? (item.querySelector('ha-dropdown > ha-icon-button, ha-icon-button') ?? null) : null;
      }`,
      `Open the menu of ${named}`,
    );
    await capture(ctx, 'The category menu');
    await press(ctx, target('ha-dropdown-item', { textIncludes: 'Delete' }), 'Choose Delete');
    const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
    if (await present(ctx, confirm, 'Wait for the delete confirmation', 5_000)) await press(ctx, confirm, 'Confirm Delete');
    await dialogClosed(ctx, 'dialog-box');
    return { deleted: true };
  },

  // --- Labels -----------------------------------------------------------------

  // One label on a light, a switch and a whole device.
  async labelThree(ctx: VerbContext, body?: { label?: string; light?: string; switch?: string; device?: string }): Promise<{ onLight: boolean; onSwitch: boolean; onDevice: boolean }> {
    const { label, light, switch: sw, device } = need('labelThree', body, 'label', 'light', 'switch', 'device');
    const made = await createLabel(ctx, label, null);
    const onLight = await labelEntity(ctx, light, made.name);
    const onSwitch = await labelEntity(ctx, sw, made.name);
    await openDeviceSettings(ctx, device);
    await press(ctx, target('ha-button', { text: 'Add label', within: 'dialog-device-registry-detail' }), 'Press Add label');
    if (!(await pickFromOpenPicker(ctx, made.name, 'label'))) throw new Error(`could not pick the label ${made.name}`);
    await press(ctx, target('ha-button', { text: 'Update', within: 'dialog-device-registry-detail' }), 'Press Update');
    await dialogClosed(ctx, 'dialog-device-registry-detail');
    return { onLight, onSwitch, onDevice: true };
  },

  async saveLabelScript(ctx: VerbContext, body?: { script?: string; label?: string }): Promise<{ saved: boolean }> {
    const { script, label } = need('saveLabelScript', body, 'script', 'label');
    const { id } = labelNamed(ctx, label);
    await createScript(ctx, script, () => ['sequence:', '  - action: homeassistant.turn_off', '    target:', `      label_id: ${id}`, 'mode: single']);
    return { saved: true };
  },

  async runScript(ctx: VerbContext, body?: { script?: string }): Promise<{ ran: boolean }> {
    const record = ctx.state.get(`script:${need('runScript', body, 'script').script}`) as { name: string; entity: string } | undefined;
    if (!record) throw new Error('No such script was made in this scenario');
    const outcome = await performAction(ctx, `action: ${record.entity}\n`, `Run ${record.name}`);
    return { ran: outcome.performed };
  },

  async takeLabelOff(ctx: VerbContext, body?: { label?: string; entity?: string }): Promise<{ removed: boolean }> {
    const { label, entity } = need('takeLabelOff', body, 'label', 'entity');
    const { name } = labelNamed(ctx, label);
    const id = await entityNamed(ctx, entity);
    await goto(ctx, `/config/entities?more-info-entity-id=${id}&more-info-view=settings`, `Open the settings of ${entity}`);
    await waitFor(ctx, target('ha-button', { text: 'Add label', within: 'entity-registry-settings-editor' }), 'Wait for the labels');
    // The chip is drawn after the settings load; the remove control is the
    // last button in its shadow (the first is the chip itself).
    await waitFor(ctx, target('ha-input-chip', { textIncludes: name, within: 'ha-labels-picker' }), `Wait for the ${name} chip`);
    await pressFound(
      ctx,
      `(ha) => {
        const picker = ha.deepAll('ha-labels-picker')[0];
        const chip = picker ? ha.deepAll('ha-input-chip', picker).find((c) => ha.visible(c) && (${TEXT})(c).includes(${JSON.stringify(name)})) : null;
        return chip && chip.shadowRoot ? (chip.shadowRoot.querySelector('[part~="remove"], .remove') ?? [...chip.shadowRoot.querySelectorAll('button')].pop() ?? null) : null;
      }`,
      `Remove ${name} from ${entity}`,
    );
    await press(ctx, target('ha-button', { text: 'Update', within: 'entity-registry-settings' }), 'Press Update');
    await dialogClosed(ctx, 'ha-more-info-dialog');
    return { removed: true };
  },
};

/**
 * A list page's filters with the Categories section open. On a wide window
 * the filter pane is already showing and has no chip to press, so the chip
 * is pressed only when it is there.
 */
async function openCategories(ctx: VerbContext, picker: string, list: string): Promise<void> {
  const section = target('div[slot="header"]', { text: 'Categories', within: 'ha-filter-categories' });
  await waitFor(ctx, target('ha-data-table', { within: picker }), `Wait for the ${list} list`, 20_000);
  if (!(await present(ctx, section, 'Look for the filter pane', 2_000))) {
    await press(ctx, target('ha-assist-chip', { within: 'ha-filter-pane-chip' }), 'Open the filters');
  }
  await press(ctx, section, 'Open Categories');
}

/** The editor menu's Assign category: type a new name, add it, save. */
async function assignNewCategory(ctx: VerbContext, editor: string, named: string): Promise<void> {
  await editorMenu(ctx, editor, 'category', 'Choose Assign category');
  const picker = target('ha-combo-box-item', { within: 'dialog-assign-category' });
  await waitFor(ctx, picker, 'Wait for the category dialog');
  await press(ctx, picker, 'Open the category picker');
  const searchBox = target('input', { within: 'ha-picker-combo-box' });
  await waitFor(ctx, searchBox, 'Wait for the category search');
  await type(ctx, searchBox, named, 'Type the new category');
  await press(ctx, target('ha-list-item-option', { textIncludes: 'Add new category' }), 'Choose Add new category');
  const add = target('ha-button[slot="primaryAction"]', { within: 'dialog-category-registry-detail' });
  await waitFor(ctx, add, 'Wait for the new category dialog');
  await press(ctx, add, 'Press Add');
  await waitFor(ctx, target('ha-combo-box-item', { textIncludes: named, within: 'dialog-assign-category' }), 'Wait for the category to be chosen');
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-assign-category' }), 'Press Save');
  await dialogClosed(ctx, 'dialog-assign-category');
}

export const verbsMeta = {
  areaWithHiddenLight: { title: 'Make an area with a visible and a hidden light' },
  showAgain: { title: 'Show a hidden entity again' },
  switchedOn: { title: 'Switch devices on' },
  switchedOff: { title: 'Switch devices off' },
  saveAreaAutomation: { title: 'Save an automation aimed at an area' },
  putInArea: { title: 'Put a device in an area' },
  floorWithAreas: { title: 'Make a floor with two areas' },
  saveFloorAutomation: { title: 'Save an automation aimed at a floor' },
  deleteFloor: { title: 'Delete a floor' },
  areasKeptWithoutFloor: { title: 'Check the areas stayed, without a floor' },
  automationInNewCategory: { title: 'File an automation under a new category' },
  plainScript: { title: 'Save a script that does nothing yet' },
  scriptInSameCategory: { title: 'File a script under a category of the same name' },
  categoriesOffered: { title: 'Read the categories a list offers' },
  deleteAutomationCategory: { title: 'Delete a category from Automations' },
  labelThree: { title: 'Label a light, a switch and a device' },
  saveLabelScript: { title: 'Save a script aimed at a label' },
  runScript: { title: 'Run a script from Actions' },
  takeLabelOff: { title: 'Take a label off an entity' },
};
