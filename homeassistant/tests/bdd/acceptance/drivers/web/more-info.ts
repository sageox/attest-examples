import { randomBytes } from 'node:crypto';

import type { VerbContext, WebPressAction } from '@sageox/attest';

import type { HaUiAction } from '../../../executors/ha-ui.js';

import { dashboardNamed, dialogsSettled, searchAndPick } from './dashboards.js';
import { capture, drag, goto, observe, paste, press, read, setSlider, target, type, until, waitFor, waitForPath } from './home.js';

// The details dialog ("more info") that opens from any device, plus the
// helpers the panel drivers (light, security, todo, ...) share. The helpers
// live here, in a module that exports verbs, because Attest bundles only
// discovered driver modules into the session VM.
//
// How a person opens a device's details here: Settings > Entities, search for
// its name, press its row. Every device is listed there, whatever dashboard it
// is (or is not) on.

export const MORE_INFO = 'ha-more-info-dialog';

/** A short random tag: the `ready` instance outlives one scenario. */
export function tag(): string {
  return randomBytes(2).toString('hex');
}

export function remembered(ctx: VerbContext, key: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`Nothing recorded under "${key}": an earlier step in this scenario must create it first`);
  return value;
}

/**
 * One real key press on whatever has focus (Attest's built-in web.press).
 * HA's sliders, lists and search fields answer to the keyboard as well as the
 * pointer. home.ts `key` does the same through ha-ui and can also target a
 * control, repeat, or hold modifiers.
 */
export async function key(ctx: VerbContext, pressed: string, label: string): Promise<void> {
  const action: WebPressAction = { executor: 'web', kind: 'press', payload: { key: pressed, timeoutMs: null, label } };
  const outcome = await ctx.dispatch(action);
  if (outcome.status !== 'completed') throw new Error(`${label}: key press ${outcome.status}`);
}

/**
 * Tag the one element `find` returns with an inert data attribute and return a
 * selector for it, so ha-ui's trusted, hit-tested press (or a scoped wait) can
 * reach it. `find` is page-side source `(ha, hostOf) => Element[]`.
 *
 * Why: ha-ui matches `text` against whole lines and needs one visible match;
 * HA lists (entity rows, dashboard sections, dialog stacks) often hold the
 * same text twice, and the right one is only known by its neighbors. The tag
 * changes nothing a person could see or trigger: the press is still a real
 * mouse event on whatever is on top, and a disabled control still refuses.
 */
export async function markOne(ctx: VerbContext, find: string, what: string): Promise<string> {
  const mark = `attest-${tag()}`;
  const { found } = await read<{ found: number }>(
    ctx,
    `(ha) => {
      const hostOf = (el, tagName) => {
        for (let c = el; c; c = c.parentNode || c.host) if (c.tagName === tagName) return c;
        return null;
      };
      const candidates = [...new Set((${find})(ha, hostOf).filter(Boolean))];
      if (candidates.length === 1) candidates[0].setAttribute('data-attest-press', ${JSON.stringify(mark)});
      return { found: candidates.length };
    }`,
    what,
  );
  if (found !== 1) throw new Error(`${what}: expected exactly one match on screen, found ${found}`);
  return `[data-attest-press="${mark}"]`;
}

/**
 * The icon button whose label starts with `label`, inside the topmost visible
 * `within` host when given. Icon buttons put the icon in ha-button's light
 * DOM, so the press goes to the outermost icon-button host, which holds both.
 */
export function markIconButton(ctx: VerbContext, label: string, within?: string): Promise<string> {
  return markOne(
    ctx,
    `(ha, hostOf) => {
      const hosts = ${JSON.stringify(within ?? null)} ? ha.deepAll(${JSON.stringify(within ?? '')}).filter((h) => ha.deepAll('*', h).some(ha.visible)) : [document];
      const scope = hosts[hosts.length - 1];
      if (!scope) return [];
      return ha.deepAll('button[aria-label^=' + JSON.stringify(${JSON.stringify(label)}) + ']', scope)
        .filter(ha.visible)
        .map((button) => hostOf(button, 'HA-ICON-BUTTON') || hostOf(button, 'HA-ICON-BUTTON-PREV') || hostOf(button, 'HA-ICON-BUTTON-TOGGLE') || hostOf(button, 'HA-OUTLINED-ICON-BUTTON') || hostOf(button, 'HA-BUTTON') || button);
    }`,
    `Find the ${label} button`,
  );
}

/** A visible element matching `css` inside the last visible `host` whose own lines include `text` exactly. */
export function markIn(ctx: VerbContext, host: string, css: string, text: string | null, what: string): Promise<string> {
  return markOne(
    ctx,
    `(ha) => {
      const hosts = ha.deepAll(${JSON.stringify(host)}).filter((h) => ha.deepAll('*', h).some(ha.visible));
      const scope = hosts[hosts.length - 1];
      if (!scope) return [];
      const want = ${JSON.stringify(text)};
      return ha.deepAll(${JSON.stringify(css)}, scope).filter(ha.visible)
        .filter((el) => want === null || (el.innerText || '').split('\\n').map((s) => s.trim()).includes(want));
    }`,
    what,
  );
}

/** A picker is ready for input once its option list has rendered. */
export async function pickerReady(ctx: VerbContext): Promise<void> {
  const outcome = await ctx.dispatch({
    executor: 'ha-ui',
    kind: 'wait',
    payload: { target: target('ha-list-item-option', { within: 'ha-picker-combo-box' }), timeoutMs: null, label: 'Wait for the picker list' },
  } as HaUiAction);
  if (outcome.status !== 'completed') throw new Error(`Wait for the picker list: ${outcome.diagnostics?.[0]?.message ?? outcome.status}`);
}

/**
 * Search a generic picker that is already open, choose the option showing
 * `choice`, and let it close. A picker commits only when its closing
 * animation ends; a screenshot renders the frame that finishes it.
 */
export async function pickOption(ctx: VerbContext, choice: string): Promise<void> {
  await pickerReady(ctx);
  await type(ctx, target('input', { within: 'ha-picker-combo-box' }), choice, `Search for ${choice}`);
  await press(ctx, target('ha-list-item-option', { text: choice }), `Pick ${choice}`);
  await letPickerClose(ctx, `Picked ${choice}`);
}

/**
 * A picker commits its choice only when its closing animation ends
 * (wa-after-hide), and ha-ui's input and reads render no frames, so the
 * session browser can leave that animation pending. Screenshots render
 * frames: take them until the list is gone (bounded).
 */
export async function letPickerClose(ctx: VerbContext, label: string): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    await capture(ctx, label);
    const { open } = await read<{ open: boolean }>(ctx, `(ha) => ({ open: ha.deepAll('ha-picker-combo-box').some(ha.visible) })`, 'Is the picker list still open?');
    if (!open) return;
  }
}

/**
 * Page-side source defining tileInfo(info) -> { name, state } for an
 * ha-tile-info. Tile cards slot their name and state as spans; summary and
 * group cards set the `primary`/`secondary` properties instead.
 */
export const TILE_INFO = `
  const tileInfo = (info) => {
    const slotted = (slot) => {
      const el = info.querySelector('[slot="' + slot + '"]');
      return el ? (el.innerText || el.textContent || '').trim() : '';
    };
    const lines = (info.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean);
    const name = String(info.primary || slotted('primary') || lines[0] || '').trim();
    const state = String(info.secondary || slotted('secondary') || lines[1] || '').trim();
    return { name, state };
  };
`;

/** The card of the one visible tile (hui-tile-card) whose name is `name`; pressing it opens the device's details. */
export function markTile(ctx: VerbContext, name: string): Promise<string> {
  return markOne(
    ctx,
    `(ha, hostOf) => {
      ${TILE_INFO}
      return ha.deepAll('hui-tile-card').filter(ha.visible)
        .filter((tile) => { const info = ha.deepAll('ha-tile-info', tile)[0]; return !!info && tileInfo(info).name === ${JSON.stringify(name)}; })
        .map((tile) => ha.deepAll('ha-card', tile)[0]);
    }`,
    `Find the ${name} tile`,
  );
}

/** The entity id Home Assistant gives the device with this name (read from the frontend's own state). */
export async function entityIdOf(ctx: VerbContext, name: string): Promise<string> {
  const { ids } = await read<{ ids: string[] }>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant').hass;
      return { ids: Object.values(hass.states).filter((s) => s.attributes.friendly_name === ${JSON.stringify(name)}).map((s) => s.entity_id) };
    }`,
    `Find "${name}" in Home Assistant`,
  );
  if (ids.length !== 1) throw new Error(`Expected one device named "${name}", found ${ids.length}`);
  return ids[0];
}

/** Open a device's details: Settings > Entities, search its name, press its row. */
export async function openDetailsOf(ctx: VerbContext, name: string): Promise<void> {
  await goto(ctx, '/config/entities', 'Open Settings > Entities');
  const search = target('input', { within: 'ha-input-search' });
  await waitFor(ctx, search, 'Wait for the entity search', 20_000);
  await type(ctx, search, name, `Search for ${name}`);
  // The row's first cell is the entity's name; its device column may repeat it.
  const row = await waitForMark(
    ctx,
    `(ha) => ha.deepAll('div.mdc-data-table__row.clickable').filter(ha.visible)
      .filter((row) => (row.innerText || '').split('\\n')[0].trim() === ${JSON.stringify(name)})`,
    `Find the "${name}" row`,
  );
  await press(ctx, target(row), `Open "${name}"`);
  await waitFor(ctx, target('ha-more-info-info', { within: MORE_INFO }), `Wait for the details of "${name}"`);
}

/** markOne, retried until the search results settle (the table filters after a debounce). */
export async function waitForMark(ctx: VerbContext, find: string, what: string, timeoutMs = 10_000): Promise<string> {
  const settled = await until<{ count: number }>(ctx, `(ha) => { const n = (${find})(ha).length; return { done: n === 1, count: n }; }`, what, timeoutMs);
  if (!settled.satisfied) throw new Error(`${what}: expected exactly one match, found ${settled.data?.count ?? 0}`);
  return markOne(ctx, `(ha) => (${find})(ha)`, what);
}

/** Close the details dialog; from a sub-view (settings, related) go back to the info view first, as its header offers. */
export async function closeDetails(ctx: VerbContext): Promise<void> {
  const { open, inSubView } = await read<{ open: boolean; inSubView: boolean }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('${MORE_INFO}')[0];
      return { open: !!dialog && ha.deepAll('*', dialog).some(ha.visible), inSubView: !!dialog && ha.deepAll('ha-icon-button-prev', dialog).some(ha.visible) };
    }`,
    'Are the details still open?',
  );
  // Some saves (a helper's settings) close the details themselves.
  if (!open) return;
  if (inSubView) {
    await press(ctx, target(await markIconButton(ctx, 'Back to info', MORE_INFO)), 'Back to the details');
    await waitFor(ctx, target('ha-more-info-info', { within: MORE_INFO }), 'Wait for the details');
  }
  await press(ctx, target(await markIconButton(ctx, 'Close', MORE_INFO)), 'Close the details');
  await until(ctx, `(ha) => ({ done: !ha.deepAll('${MORE_INFO}').some((d) => ha.deepAll('*', d).some(ha.visible)) })`, 'Wait for the details to close', 10_000);
}


/** The state Home Assistant's frontend holds for the device named `name`. */
const STATE_OF = (name: string) => `
  const hass = document.querySelector('home-assistant').hass;
  const stateObj = Object.values(hass.states).find((s) => s.attributes.friendly_name === ${JSON.stringify(name)});
`;

/** Wait until the frontend reports `condition` (page-side, over `stateObj`) for the device. */
export async function untilState(ctx: VerbContext, name: string, condition: string, label: string, timeoutMs = 15_000): Promise<{ satisfied: boolean; state: string | null }> {
  const settled = await until<{ state: string | null }>(
    ctx,
    `() => {
      ${STATE_OF(name)}
      return { done: !!stateObj && (${condition}), state: stateObj ? stateObj.state : null };
    }`,
    label,
    timeoutMs,
  );
  return { satisfied: settled.satisfied, state: settled.data?.state ?? null };
}

/** A command button (ha-control-button) in the details, by its label (a property, not an attribute). */
function markCommand(ctx: VerbContext, label: string): Promise<string> {
  return markOne(
    ctx,
    `(ha) => ha.deepAll('ha-control-button', ha.deepAll('${MORE_INFO}')[0] || document).filter(ha.visible).filter((b) => b.label === ${JSON.stringify(label)})`,
    `Find ${label}`,
  );
}

/** Make sure the details on screen belong to `name`; open them otherwise. */
export async function detailsOf(ctx: VerbContext, name: string): Promise<void> {
  const { title } = await read<{ title: string }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('${MORE_INFO}').find((d) => ha.deepAll('ha-more-info-info', d).some(ha.visible));
      const main = dialog ? ha.deepAll('p.main', dialog)[0] : null;
      return { title: main ? (main.innerText || '').trim() : '' };
    }`,
    'Whose details are open?',
  );
  if (title !== name) await openDetailsOf(ctx, name);
}

/** Press the details' power ("Toggle") button and wait for Home Assistant to report `to`. */
export async function toggleInDetails(ctx: VerbContext, name: string, to: 'on' | 'off'): Promise<boolean> {
  // Lights show a power ("Toggle") button; switches and simple fans one big switch.
  const { bigSwitch } = await read<{ bigSwitch: boolean }>(
    ctx,
    `(ha) => ({ bigSwitch: ha.deepAll('ha-state-control-toggle ha-control-switch, ha-control-switch', ha.deepAll('${MORE_INFO}')[0] || document).some(ha.visible) })`,
    'Which power control do the details show?',
  );
  const control = bigSwitch ? target('ha-control-switch', { within: MORE_INFO }) : target(await markIconButton(ctx, 'Toggle', MORE_INFO));
  await press(ctx, control, `Switch ${name} ${to}`);
  return (await untilState(ctx, name, `stateObj.state === '${to}'`, `Wait for ${name} to be ${to}`)).satisfied;
}

/** The Unix time (seconds) the frontend's clock reads now. */
export async function pageNow(ctx: VerbContext): Promise<number> {
  const { now } = await read<{ now: number }>(ctx, '() => ({ now: Date.now() / 1000 })', 'Note the time');
  return now;
}


// --- What uses a device (the details' Related view) ---------------------------

const RELATED_HEADERS: Record<string, string> = { automation: 'Automations', script: 'Scripts', scene: 'Scenes' };

/**
 * The name this scenario gave the automation, script or scene it made under
 * `name` (names carry a per-run tag). A scene made with the automations
 * driver's createScene is recorded there as `sceneName`.
 */
function relatedName(ctx: VerbContext, kind: string, name: string): string {
  const mine = ctx.state.get(`related:${kind}:${name}`);
  if (typeof mine === 'string') return mine;
  const scene = ctx.state.get('sceneName');
  if (kind === 'scene' && typeof scene === 'string' && scene.startsWith(`${name} `)) return scene;
  throw new Error(`No ${kind} named "${name}" was made earlier in this scenario`);
}

/** The editor's own menu > "Edit in YAML", then paste the YAML over the starter content. */
async function pasteIntoEditorAsYaml(ctx: VerbContext, editor: string | null, lines: string[], label: string): Promise<void> {
  if (editor) {
    await press(ctx, target('ha-dropdown[slot="toolbar-icon"] > ha-icon-button[aria-haspopup="menu"]', { within: editor }), 'Open the editor menu');
    await press(ctx, target('ha-dropdown-item[value="toggle_yaml_mode"]'), 'Choose Edit in YAML');
  }
  await waitFor(ctx, target('.cm-content', { within: 'ha-code-editor' }), 'Wait for the YAML editor');
  await paste(ctx, target('.cm-content', { within: 'ha-code-editor' }), [...lines, ''].join('\n'), label);
}


// --- A device's own settings (a toggle helper this run makes) ---------------

const SETTINGS_TAB = 'entity-settings-helper-tab';

/** The tagged name this scenario gave the toggle it made (or renamed) under `name`. */
function toggleNamed(ctx: VerbContext, name: string): string {
  return remembered(ctx, `toggle:${name}`);
}

/** Search an open picker and press the FIRST option showing exactly `choice` (icon pickers list a custom item too). */
async function pickFirstOption(ctx: VerbContext, choice: string): Promise<void> {
  await pickerReady(ctx);
  await type(ctx, target('input', { within: 'ha-picker-combo-box' }), choice, `Search for ${choice}`);
  const option = await waitForMark(
    ctx,
    `(ha) => ha.deepAll('ha-list-item-option', ha.deepAll('ha-picker-combo-box').pop() || document).filter(ha.visible)
      .filter((o) => (o.innerText || '').split('\\n').map((s) => s.trim()).includes(${JSON.stringify(choice)})).slice(0, 1)`,
    `Find ${choice} in the list`,
  );
  await press(ctx, target(option), `Pick ${choice}`);
  await letPickerClose(ctx, `Picked ${choice}`);
}

async function openSettingsOf(ctx: VerbContext, name: string): Promise<void> {
  await openDetailsOf(ctx, name);
  await press(ctx, target(await markIconButton(ctx, 'Settings', MORE_INFO)), 'Open its settings');
  await waitFor(ctx, target(SETTINGS_TAB, { within: MORE_INFO }), 'Wait for its settings');
}

/** Which area the area field inside `scope` shows, by name ('' when none). */
async function areaFieldShows(ctx: VerbContext, scope: string): Promise<string> {
  const { area } = await read<{ area: string }>(
    ctx,
    `(ha) => {
      const hass = document.querySelector('home-assistant').hass;
      const picker = ha.deepAll('ha-area-picker', ha.deepAll(${JSON.stringify(scope)}).pop() || document).find(ha.visible);
      const id = picker ? picker.value : null;
      return { area: id && hass.areas[id] ? hass.areas[id].name : '' };
    }`,
    'Read the area field',
  );
  return area;
}

/** The room (area name) the frontend files the device under: its own area, else its device's; '' for none. */
async function roomOf(ctx: VerbContext, device: string): Promise<string> {
  const { area } = await read<{ area: string }>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant').hass;
      const state = Object.values(hass.states).find((s) => s.attributes.friendly_name === ${JSON.stringify(device)});
      const entry = state && hass.entities[state.entity_id];
      const deviceEntry = entry && entry.device_id ? hass.devices[entry.device_id] : null;
      const areaId = (entry && entry.area_id) || (deviceEntry && deviceEntry.area_id) || null;
      return { area: areaId && hass.areas[areaId] ? hass.areas[areaId].name : '' };
    }`,
    `Read the room of "${device}"`,
  );
  return area;
}

/**
 * Set the device's room ('' clears it), then close its details. A device's
 * main entity takes the room from its device (details > settings > "change
 * the device name"); an entity with no device has its own Area field in its
 * settings, saved with Update.
 */
async function setDeviceRoom(ctx: VerbContext, device: string, room: string): Promise<void> {
  await openDetailsOf(ctx, device);
  await press(ctx, target(await markIconButton(ctx, 'Settings', MORE_INFO)), 'Open its settings');
  const editor = 'entity-registry-settings-editor';
  await waitFor(ctx, target(editor, { within: MORE_INFO }), 'Wait for its settings');
  const { viaDevice } = await read<{ viaDevice: boolean }>(
    ctx,
    `(ha) => ({ viaDevice: ha.deepAll('button.link', ha.deepAll('${editor}')[0] || document).some((b) => ha.visible(b) && (b.innerText || '').trim() === 'change the device name') })`,
    'Does a device hold its room?',
  );
  const scope = viaDevice ? 'dialog-device-registry-detail' : editor;
  if (viaDevice) {
    await press(ctx, target('button.link', { text: 'change the device name', within: editor }), 'Open the device settings', 15_000);
    await waitFor(ctx, target('ha-area-picker', { within: scope }), 'Wait for the device settings');
  }
  if (room === '') {
    const clear = await markOne(
      ctx,
      `(ha) => ha.deepAll('ha-area-picker', ha.deepAll('${scope}').pop() || document).flatMap((p) => ha.deepAll('ha-icon-button.clear', p)).filter(ha.visible)`,
      "Find the area field's Clear button",
    );
    await press(ctx, target(clear), 'Clear the area');
  } else {
    await press(ctx, target(await markIn(ctx, scope, 'ha-area-picker', null, 'Find the area field')), 'Open the area picker');
    await pickOption(ctx, room);
  }
  const picked = await areaFieldShows(ctx, scope);
  if (picked !== room) throw new Error(`Set the area to "${room}" but the area field shows "${picked}"`);
  if (viaDevice) {
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Update', within: scope }), 'Press Update');
    await until(ctx, `(ha) => ({ done: !ha.deepAll('${scope}').some((d) => ha.deepAll('ha-area-picker', d).some(ha.visible)) })`, 'Wait for the device settings to close', 10_000);
  } else {
    await press(ctx, target('ha-button', { text: 'Update', within: 'entity-registry-settings' }), 'Press Update');
  }
  await until(ctx, `() => {
    const hass = document.querySelector('home-assistant').hass;
    const state = Object.values(hass.states).find((s) => s.attributes.friendly_name === ${JSON.stringify(device)});
    const entry = state && hass.entities[state.entity_id];
    const deviceEntry = entry && entry.device_id ? hass.devices[entry.device_id] : null;
    const areaId = (entry && entry.area_id) || (deviceEntry && deviceEntry.area_id) || null;
    const area = areaId && hass.areas[areaId] ? hass.areas[areaId].name : '';
    return { done: area === ${JSON.stringify(room)}, area };
  }`, `Wait for Home Assistant to file "${device}" under "${room || 'no room'}"`, 10_000);
  await closeDetails(ctx);
}

/** Poll entityFacts until `condition` (page-side, over `fact`) holds or 10 s pass. */
async function untilFacts(ctx: VerbContext, name: string, condition: string): Promise<{ found: boolean; icon: string; room: string }> {
  const settled = await until<{ found: boolean; icon: string; room: string }>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant').hass;
      const state = Object.values(hass.states).find((s) => s.attributes.friendly_name === ${JSON.stringify(name)});
      const entry = state && hass.entities[state.entity_id];
      const areaId = entry ? entry.area_id : null;
      const fact = { found: !!state, icon: state ? String(state.attributes.icon || '') : '', room: areaId && hass.areas[areaId] ? hass.areas[areaId].name : '' };
      return { done: fact.found && (${condition}), ...fact };
    }`,
    `Read "${name}" in Home Assistant`,
    10_000,
  );
  return { found: settled.data?.found ?? false, icon: settled.data?.icon ?? '', room: settled.data?.room ?? '' };
}

/** Make a Toggle helper named `name` plus a per-run tag; later steps find it by `name` (see shownName). */
async function makeToggle(ctx: VerbContext, asked: string): Promise<{ name: string; created: boolean }> {
  const name = `${asked} ${tag()}`;
  await goto(ctx, '/config/helpers', 'Open Settings > Helpers');
  // The page's "Create helper" button: the floating one, or the one in the
  // empty page's middle when there are no helpers yet.
  await waitFor(ctx, target('ha-button', { text: 'Create helper', within: 'ha-config-helpers' }), 'Wait for Helpers', 20_000);
  const create = await markOne(ctx, `(ha) => ha.deepAll('ha-button', ha.deepAll('ha-config-helpers')[0] || document).filter(ha.visible).filter((b) => (b.innerText || '').trim() === 'Create helper').slice(0, 1)`, 'Find Create helper');
  await press(ctx, target(create), 'Press Create helper');
  await press(ctx, target('ha-list-item', { text: 'Toggle' }), 'Choose Toggle', 15_000);
  const nameField = target('input', { within: 'ha-input_boolean-form' });
  await waitFor(ctx, nameField, 'Wait for the toggle form');
  await type(ctx, nameField, name, 'Name the toggle');
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create' }), 'Press Create');
  const created = await until(
    ctx,
    `() => ({ done: Object.values(document.querySelector('home-assistant').hass.states).some((s) => s.attributes.friendly_name === ${JSON.stringify(name)}) })`,
    `Wait for "${name}"`,
    15_000,
  );
  ctx.state.set(`toggle:${asked}`, name);
  return { name, created: created.satisfied };
}

/**
 * The name a device has on screen: a switch this scenario made carries a
 * per-run tag after the name the Gherkin uses; a demo device is as named.
 */
export function shownName(ctx: VerbContext, name: string): string {
  const made = ctx.state.get(`toggle:${name}`);
  return typeof made === 'string' ? made : name;
}

// --- Helpers that are their own integration entry (groups, templates) --------

export const HELPER_DIALOG = 'dialog-helper-detail';
export const FLOW = 'dialog-data-entry-flow';

/** Settings > Helpers > Create helper, then the kind and its sub-kind, as a person picks them. */
export async function startHelper(ctx: VerbContext, kind: string, subKind: string): Promise<void> {
  await goto(ctx, '/config/helpers', 'Open Helpers');
  const create = target('ha-button', { text: 'Create helper', within: 'ha-config-helpers' });
  await waitFor(ctx, create, 'Wait for Helpers', 20_000);
  await press(ctx, create, 'Press Create helper');
  await press(ctx, target('ha-list-item', { text: kind, within: HELPER_DIALOG }), `Choose ${kind}`, 15_000);
  await press(ctx, target('ha-list-item', { text: subKind, within: FLOW }), `Choose ${subKind}`, 15_000);
}

/** Submit the helper's form, then Finish once Home Assistant has made it. */
export async function finishHelper(ctx: VerbContext): Promise<void> {
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Submit', within: FLOW }), 'Press Submit');
  const finish = target('ha-button[slot="primaryAction"]', { text: 'Finish', within: FLOW });
  await waitFor(ctx, finish, 'Wait for Home Assistant to make it', 15_000);
  await press(ctx, finish, 'Press Finish');
  await until(ctx, `(ha) => ({ done: !ha.deepAll('${FLOW}, ${HELPER_DIALOG}').flatMap((d) => ha.deepAll('ha-button', d)).some(ha.visible) })`, 'Wait for the helper dialog to close', 10_000);
  await dialogsSettled(ctx);
}

/**
 * Delete a helper that is its own integration entry (a group, a template
 * sensor): its details > Settings > Delete, confirmed. Home Assistant removes
 * the whole entry, so nothing of it is left behind for the next scenario.
 */
export async function deleteHelperEntity(ctx: VerbContext, name: string): Promise<boolean> {
  // A helper linked to a device is listed under its own name, while Home
  // Assistant names it "<device> <name>" elsewhere; both count as it.
  await openDetailsOf(ctx, name);
  await press(ctx, target(await markIconButton(ctx, 'Settings', MORE_INFO)), 'Open its settings');
  const remove = target('ha-button', { text: 'Delete', within: 'entity-registry-settings' });
  await waitFor(ctx, remove, 'Wait for its settings', 15_000);
  await press(ctx, remove, `Delete ${name}`);
  await press(ctx, target('ha-button', { text: 'Delete', within: 'dialog-box' }), 'Confirm Delete');
  const gone = await until(
    ctx,
    `() => ({ done: !Object.values(document.querySelector('home-assistant').hass.states).some((s) => { const n = String(s.attributes.friendly_name || ''); return n === ${JSON.stringify(name)} || n.endsWith(${JSON.stringify(' ' + name)}); }) })`,
    `Wait for "${name}" to be gone`,
    15_000,
  );
  await dialogsSettled(ctx);
  return gone.satisfied;
}

// --- A battery reading for a demo vacuum ----------------------------------------

// The demo's vacuums come without a battery sensor. The stand-in is a template
// sensor helper linked to the vacuum's device, named with this prefix so a
// leftover from an earlier run is recognized and removed first.
const BATTERY_READING = 'Battery reading';

/** Friendly names of the battery stand-ins already linked to the device of the entity named `name`. */
async function batteryReadingsOn(ctx: VerbContext, name: string): Promise<string[]> {
  const { names } = await read<{ names: string[] }>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant').hass;
      const own = Object.values(hass.states).find((s) => s.attributes.friendly_name === ${JSON.stringify(name)});
      const device = own && hass.entities[own.entity_id] ? hass.entities[own.entity_id].device_id : null;
      const names = Object.values(hass.entities)
        .filter((e) => device && e.device_id === device && e.platform === 'template')
        .map((e) => hass.states[e.entity_id] ? String(hass.states[e.entity_id].attributes.friendly_name || '') : '')
        .map((n) => n.slice(Math.max(0, n.indexOf(${JSON.stringify(BATTERY_READING)}))))
        .filter((n) => n.startsWith(${JSON.stringify(BATTERY_READING)}));
      return { names };
    }`,
    `Look for battery readings already on ${name}`,
  );
  return names;
}

export const verbs = {
  async openDetails(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; opened: boolean }> {
    if (!body?.device) throw new Error('openDetails needs the device name');
    await openDetailsOf(ctx, body.device);
    return { device: body.device, opened: true };
  },

  // A main entity takes its area from its device (2026.x), so the room is set
  // in the device's own settings: details > settings > "change the device
  // name". Leaves the device where it is if it is already in that room, and
  // notes the room it was in first so restoreRoom can put it back.
  async ensureRoom(ctx: VerbContext, body?: { device?: string; room?: string }): Promise<{ device: string; room: string; area: string; inRoom: boolean; movedNow: boolean }> {
    const device = body?.device;
    const room = body?.room;
    if (!device || !room) throw new Error('ensureRoom needs the device and the room');
    const before = await roomOf(ctx, device);
    if (ctx.state.get(`roomBefore:${device}`) === undefined) ctx.state.set(`roomBefore:${device}`, before);
    if (before !== room) await setDeviceRoom(ctx, device, room);
    const area = await roomOf(ctx, device);
    return { device, room, area, inRoom: area === room, movedNow: before !== room };
  },

  // Put the device back in the room it was in before ensureRoom moved it
  // (no room at all, for most demo devices). Rooms on shared devices are
  // global state other scenarios read.
  async restoreRoom(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; room: string; area: string; restored: boolean }> {
    const device = body?.device;
    if (!device) throw new Error('restoreRoom needs the device');
    const original = ctx.state.get(`roomBefore:${device}`);
    if (typeof original !== 'string') throw new Error(`No earlier room was noted for "${device}": an earlier step must have moved it`);
    if ((await roomOf(ctx, device)) !== original) await setDeviceRoom(ctx, device, original);
    const area = await roomOf(ctx, device);
    return { device, room: original === '' ? '(no room)' : original, area: area === '' ? '(no room)' : area, restored: area === original };
  },

  // --- Controlling a device from its details --------------------------------

  // The home has exactly one device by this name (what the frontend lists).
  async knowsDevice(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; found: boolean }> {
    const device = body?.device;
    if (!device) throw new Error('knowsDevice needs the device');
    const { count } = await read<{ count: number }>(
      ctx,
      `() => {
        const hass = document.querySelector('home-assistant').hass;
        return { count: Object.values(hass.states).filter((s) => s.attributes.friendly_name === ${JSON.stringify(device)}).length };
      }`,
      `Look for "${device}"`,
    );
    return { device, found: count === 1 };
  },

  async turnOnFromDetails(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; on: boolean }> {
    const device = body?.device;
    if (!device) throw new Error('turnOnFromDetails needs the device');
    await detailsOf(ctx, device);
    const already = await untilState(ctx, device, "stateObj.state === 'on'", `Is ${device} on?`, 500);
    const on = already.satisfied || (await toggleInDetails(ctx, device, 'on'));
    await capture(ctx, `${device} on`);
    return { device, on };
  },

  // The brightness slider answers to the keyboard like any slider: press it
  // to take focus (that sets it where it was pressed), Home for its minimum,
  // then PageUp in tenths and the arrows in single points to land exactly.
  async dimFromDetails(ctx: VerbContext, body?: { device?: string; percent?: string }): Promise<{ device: string; percent: number; reported: number | null; matches: boolean }> {
    const device = body?.device;
    const percent = Number(body?.percent);
    if (!device || !Number.isInteger(percent) || percent < 1 || percent > 100) throw new Error('dimFromDetails needs the device and a whole percent 1-100');
    await detailsOf(ctx, device);
    // The light's own big slider: a light group's details also list each
    // member light with a slider of its own, further down.
    const slider = await markIn(ctx, 'ha-state-control-light-brightness', 'ha-control-slider', null, 'Find the brightness slider');
    await press(ctx, target(slider), 'Take hold of the brightness slider');
    const { min, max, step } = await read<{ min: number; max: number; step: number }>(
      ctx,
      `(ha) => { const el = ha.deepAll('${slider}')[0]; return el ? { min: Number(el.min), max: Number(el.max), step: Number(el.step) || 1 } : { min: 1, max: 100, step: 1 }; }`,
      'Read the slider range',
    );
    await key(ctx, 'Home', 'Brightness to its minimum');
    // ha-control-slider: PageUp adds max(step, (max - min) / 10), rounded to the step.
    const tenth = Math.max(step, (max - min) / 10);
    let value = min;
    while (Math.round((value + tenth) / step) * step <= percent) {
      value = Math.round((value + tenth) / step) * step;
      await key(ctx, 'PageUp', `Brightness up a tenth (${value}%)`);
    }
    while (value < percent) {
      value += step;
      await key(ctx, 'ArrowUp', `Brightness up one (${value}%)`);
    }
    const settled = await until<{ pct: number | null }>(
      ctx,
      `() => {
        ${STATE_OF(device)}
        const b = stateObj ? stateObj.attributes.brightness : null;
        const pct = typeof b === 'number' ? Math.round((b / 255) * 100) : null;
        return { done: pct !== null && Math.abs(pct - ${percent}) <= 1, pct };
      }`,
      `Wait for Home Assistant to report ${percent}%`,
      15_000,
    );
    await capture(ctx, `${device} at ${percent}%`);
    return { device, percent, reported: settled.data?.pct ?? null, matches: settled.satisfied };
  },

  // The color wheel in the light's details (its "Color" button): a drag from
  // the wheel's white center out toward the color, stopping short of the rim
  // (hue is the angle, saturation the distance; src/components/
  // ha-hs-color-picker.ts). A press alone would pick the center: white.
  async colorFromDetails(ctx: VerbContext, body?: { device?: string; color?: string }): Promise<{ device: string; color: string; hue: number | null; saturation: number | null; matches: boolean }> {
    const device = body?.device;
    const color = (body?.color ?? '').toLowerCase();
    // CSS named-color hues, as Home Assistant's color_name resolves them.
    const hues: Record<string, number> = { red: 0, orange: 39, yellow: 60, green: 120, cyan: 180, blue: 240, purple: 300, pink: 350 };
    if (!device || !(color in hues)) throw new Error(`colorFromDetails needs the device and one of ${Object.keys(hues).join(', ')}`);
    await detailsOf(ctx, device);
    await press(ctx, target(await markIconButton(ctx, 'Color', MORE_INFO)), 'Show the color wheel');
    const wheel = await waitForMark(ctx, `(ha) => ha.deepAll('ha-hs-color-picker', ha.deepAll('${MORE_INFO}')[0] || document).flatMap((p) => ha.deepAll('canvas', p)).filter(ha.visible).slice(0, 1)`, 'Find the color wheel');
    const { radius } = await read<{ radius: number }>(ctx, `(ha) => { const c = ha.deepAll('${wheel}')[0]; return { radius: c ? c.getBoundingClientRect().width / 2 : 0 }; }`, 'Measure the color wheel');
    if (radius < 20) throw new Error('The color wheel is too small to aim at');
    // 85% of the way out: a strong color, clear of the rim's edge.
    const angle = (hues[color] * Math.PI) / 180;
    const reach = radius * 0.85;
    await drag(ctx, target(wheel), { dx: Math.round(Math.cos(angle) * reach), dy: Math.round(Math.sin(angle) * reach) }, `Drag from white out to ${color}`);
    // A light with its own white channels (RGBW, RGBWW) mixes them into the
    // color: at full white a wheel's blue reads as pale blue. Turning them
    // down under the wheel is how a person gets the color itself.
    for (const caption of ['White brightness', 'Cold white brightness', 'Warm white brightness']) {
      const { lit } = await read<{ lit: boolean }>(
        ctx,
        `(ha) => ({ lit: ha.deepAll('ha-labeled-slider', ha.deepAll('${MORE_INFO}')[0] || document).some((s) => ha.visible(s) && s.caption === ${JSON.stringify(caption)} && Number(s.value) > 0) })`,
        `Is ${caption} on?`,
      );
      if (!lit) continue;
      const slider = await markOne(ctx, `(ha) => ha.deepAll('ha-labeled-slider', ha.deepAll('${MORE_INFO}')[0] || document).filter((s) => ha.visible(s) && s.caption === ${JSON.stringify(caption)})`, `Find ${caption}`);
      await setSlider(ctx, target(slider), 0, `Turn ${caption} down`);
    }
    const settled = await until<{ hue: number | null; saturation: number | null }>(
      ctx,
      `() => {
        ${STATE_OF(device)}
        const hs = stateObj && Array.isArray(stateObj.attributes.hs_color) ? stateObj.attributes.hs_color : null;
        const gap = hs ? Math.abs(((hs[0] - ${hues[color]}) % 360 + 540) % 360 - 180) : 360;
        return { done: !!hs && gap <= 15 && hs[1] >= 50, hue: hs ? Math.round(hs[0]) : null, saturation: hs ? Math.round(hs[1]) : null };
      }`,
      `Wait for Home Assistant to report ${color}`,
      15_000,
    );
    await capture(ctx, `${device} set to ${color}`);
    return { device, color, hue: settled.data?.hue ?? null, saturation: settled.data?.saturation ?? null, matches: settled.satisfied };
  },

  // The thermostat's + and - buttons in its details, pressed until the target
  // it shows is the one asked for.
  async setTargetFromDetails(ctx: VerbContext, body?: { device?: string; degrees?: string }): Promise<{ device: string; shown: number | null; matches: boolean }> {
    const device = body?.device;
    const degrees = Number(body?.degrees);
    if (!device || !Number.isFinite(degrees)) throw new Error('setTargetFromDetails needs the thermostat and the degrees');
    await detailsOf(ctx, device);
    const shownTarget = async (): Promise<number | null> => {
      const { value } = await read<{ value: number | null }>(
        ctx,
        `(ha) => {
          const control = ha.deepAll('ha-state-control-climate-temperature', ha.deepAll('${MORE_INFO}')[0] || document).find(ha.visible);
          const big = control ? ha.deepAll('ha-big-number', control).find(ha.visible) : null;
          return { value: big && typeof big.value === 'number' ? big.value : null };
        }`,
        'Read the target the thermostat shows',
      );
      return value;
    };
    await waitFor(ctx, target('ha-state-control-climate-temperature', { within: MORE_INFO }), `Wait for the ${device} controls`);
    // Bounded: 7-35 °C in half degrees is at most 56 presses.
    for (let i = 0; i < 60; i += 1) {
      const now = await shownTarget();
      if (now === null) throw new Error(`${device}: the details show no target temperature`);
      if (Math.abs(now - degrees) < 0.01) break;
      const label = now < degrees ? 'Increase temperature' : 'Decrease temperature';
      await press(ctx, target(await markIconButton(ctx, label, MORE_INFO)), `${label} (${now})`);
    }
    const shown = await shownTarget();
    await capture(ctx, `${device} set to ${shown}`);
    return { device, shown, matches: shown !== null && Math.abs(shown - degrees) < 0.01 };
  },

  // A robot vacuum that is back on its dock. The demo vacuum takes 30 s to
  // drive home after "Return home".
  async ensureVacuumDocked(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; docked: boolean }> {
    const device = body?.device;
    if (!device) throw new Error('ensureVacuumDocked needs the vacuum');
    const docked = await untilState(ctx, device, "stateObj.state === 'docked'", `Is ${device} docked?`, 500);
    if (docked.satisfied) return { device, docked: true };
    await detailsOf(ctx, device);
    if (docked.state !== 'returning') {
      await press(ctx, target(await markCommand(ctx, 'Return home')), 'Send it home');
    }
    const home = await untilState(ctx, device, "stateObj.state === 'docked'", `Wait for ${device} to dock`, 45_000);
    await closeDetails(ctx);
    return { device, docked: home.satisfied };
  },

  // The vacuum's commands in its details: start/pause (one button that
  // switches) and return home, in one row of buttons.
  async vacuumCommands(ctx: VerbContext): Promise<{ rows: string[][]; startPauseAndHomeTogether: boolean }> {
    await waitFor(ctx, target('ha-control-button-group', { within: MORE_INFO }), 'Wait for the vacuum commands');
    const { rows } = await read<{ rows: string[][] }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${MORE_INFO}')[0];
        const groups = dialog ? ha.deepAll('ha-control-button-group', dialog).filter(ha.visible) : [];
        return { rows: groups.map((g) => ha.deepAll('ha-control-button', g).filter(ha.visible).map((b) => b.label || b.getAttribute('label') || '')) };
      }`,
      'Read the rows of vacuum commands',
    );
    const together = rows.some((row) => (row.includes('Start') || row.includes('Pause')) && row.includes('Return home'));
    return { rows, startPauseAndHomeTogether: together };
  },

  async startVacuum(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; started: boolean }> {
    const device = body?.device;
    if (!device) throw new Error('startVacuum needs the vacuum');
    await detailsOf(ctx, device);
    await press(ctx, target(await markCommand(ctx, 'Start')), `Start ${device}`);
    const cleaning = await untilState(ctx, device, "stateObj.state === 'cleaning'", `Wait for ${device} to start cleaning`);
    await capture(ctx, `${device} cleaning`);
    return { device, started: cleaning.satisfied };
  },

  // A battery level for the vacuum's device, the way its own integration
  // would report one: Helpers > Template > Sensor, Battery, %, linked to the
  // vacuum's device. Any stand-in an earlier run left on it goes first.
  async vacuumBattery(ctx: VerbContext, body?: { vacuum?: string; percent?: string }): Promise<{ vacuum: string; reading: string; leftovers: number; reported: boolean }> {
    const vacuum = body?.vacuum;
    const percent = Number(body?.percent);
    if (!vacuum || !Number.isInteger(percent) || percent < 0 || percent > 100) throw new Error('vacuumBattery needs the vacuum and a whole percent 0-100');
    await goto(ctx, '/config/entities', 'Open Settings > Entities');
    await waitFor(ctx, target('input', { within: 'ha-input-search' }), 'Wait for the entities', 20_000);
    const leftovers = await batteryReadingsOn(ctx, vacuum);
    for (const name of leftovers) {
      if (!(await deleteHelperEntity(ctx, name))) throw new Error(`Could not remove the leftover battery reading "${name}"`);
    }
    const name = `${BATTERY_READING} ${tag()}`;
    await startHelper(ctx, 'Template', 'Sensor');
    const nameField = target('input:not([type="checkbox"]):not([type="file"]):not([type="radio"])', { within: 'ha-selector-text' });
    await waitFor(ctx, nameField, 'Wait for the sensor form');
    await type(ctx, nameField, name, `Name it ${name}`);
    // The state template is the only code editor showing; the others sit
    // under the collapsed "Additional options".
    await paste(ctx, target('.cm-content', { within: FLOW }), String(percent), `State: ${percent}`);
    await searchAndPick(ctx, target('ha-combo-box-item', { within: 'ha-device-class-picker' }), 'Battery', 'Battery', 'Device class');
    await searchAndPick(ctx, target('ha-combo-box-item', { within: 'ha-unit-of-measurement-picker' }), '%', '%', 'Unit of measurement');
    await searchAndPick(ctx, target('ha-combo-box-item', { within: 'ha-device-picker' }), vacuum, vacuum, 'Device');
    await finishHelper(ctx);
    const made = await observe<{ reading: string | null }>(
      ctx,
      '/api/states',
      `(states) => {
        const s = states.find((x) => String(x.attributes.friendly_name || '').includes(${JSON.stringify(name)}));
        return { done: !!s && Number(s.state) === ${percent} && s.attributes.device_class === 'battery', reading: s ? String(s.attributes.friendly_name) : null };
      }`,
      `Wait for ${name} to report ${percent}%`,
    );
    const reading = made.data?.reading ?? name;
    // Removal finds it in the entities list by its own name.
    ctx.state.set(`battery:${vacuum}`, name);
    return { vacuum, reading, leftovers: leftovers.length, reported: made.satisfied };
  },

  // The battery in the details' header, beside the state: the level and its
  // battery icon.
  async batteryInDetails(ctx: VerbContext, body?: { percent?: string }): Promise<{ text: string; level: number | null; icon: boolean; matches: boolean }> {
    const percent = Number(body?.percent);
    const seen = await until<{ text: string; icon: boolean }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${MORE_INFO}')[0];
        const header = dialog ? ha.deepAll('ha-more-info-state-header', dialog).find(ha.visible) : null;
        const battery = header ? ha.deepAll('span.battery', header).find(ha.visible) : null;
        const text = battery ? ha.text(battery) : '';
        const icon = !!battery && ha.deepAll('ha-battery-icon', battery).some(ha.visible);
        return { done: text !== '' && icon, text, icon };
      }`,
      'Look for the battery at the top of the details',
      10_000,
    );
    await waitFor(ctx, target('span.battery', { within: 'ha-more-info-state-header' }), 'The battery in the details');
    const text = seen.data?.text ?? '';
    const digits = text.match(/\d+/);
    const level = digits ? Number(digits[0]) : null;
    return { text, level, icon: seen.data?.icon === true, matches: level === percent && /%/.test(text) };
  },

  async removeVacuumBattery(ctx: VerbContext, body?: { vacuum?: string }): Promise<{ reading: string; removed: boolean }> {
    const vacuum = body?.vacuum;
    if (!vacuum) throw new Error('removeVacuumBattery needs the vacuum');
    const reading = remembered(ctx, `battery:${vacuum}`);
    return { reading, removed: await deleteHelperEntity(ctx, reading) };
  },

  // --- Adding a device to a dashboard -----------------------------------------

  // The details' menu > Device info leads to the device's page; its "Add to…"
  // offers "Add to a dashboard". Choose the dashboard, Next, and save the
  // device section Home Assistant suggests for a sections view.
  async addToDashboardFromDetails(ctx: VerbContext, body?: { title?: string }): Promise<{ device: string; added: boolean; toast: boolean }> {
    const { title, path } = dashboardNamed(ctx, String(body?.title));
    const urlPath = path.replace(/^\//, '');
    const { device } = await read<{ device: string }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${MORE_INFO}').find((d) => ha.deepAll('ha-more-info-info', d).some(ha.visible));
        const main = dialog ? ha.deepAll('p.main', dialog)[0] : null;
        return { device: main ? (main.innerText || '').trim() : '' };
      }`,
      'Whose details are open?',
    );
    if (!device) throw new Error('addToDashboardFromDetails needs a device\'s details open: an earlier step opens them');
    await press(ctx, target(await markIconButton(ctx, 'Menu', MORE_INFO)), 'Open the details menu');
    await press(ctx, target('ha-dropdown-item[value="device"]'), 'Choose Device info');
    if (!(await waitForPath(ctx, '/config/devices/device/', 'Wait for the device page', 15_000))) throw new Error('Device info did not open the device page');
    const addTo = target('ha-button', { text: 'Add to…', within: 'ha-config-device-page' });
    await waitFor(ctx, addTo, 'The device page', 20_000);
    await press(ctx, addTo, 'Press Add to…');
    await press(ctx, target('button', { text: 'Add to a dashboard', within: 'dialog-device-add-to' }), 'Choose Add to a dashboard');
    // The view picker: choose the dashboard; Next enables once its views load.
    await press(ctx, target('ha-picker-field', { within: 'hui-dialog-select-view' }), 'Open the dashboard picker', 15_000);
    const option = await markOne(ctx, `(ha) => ha.deepAll('ha-dropdown-item').filter(ha.visible).filter((i) => i.value === ${JSON.stringify(urlPath)})`, `Find ${title} in the list`);
    await press(ctx, target(option), `Choose ${title}`);
    const ready = await until(
      ctx,
      `(ha) => { const host = ha.deepAll('hui-dialog-select-view')[0]; const next = host ? ha.deepAll('ha-button[slot="primaryAction"]', host)[0] : undefined; return { done: !!next && ha.visible(next) && next.disabled !== true }; }`,
      `Wait for the views of ${title}`,
      10_000,
    );
    if (!ready.satisfied) throw new Error(`${title} offered no view to add to`);
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'hui-dialog-select-view' }), 'Press Next');
    await press(ctx, target('ha-button', { text: 'Save', within: 'hui-dialog-edit-section' }), 'Press Save', 15_000);
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('hui-dialog-edit-section').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for the section editor to close', 10_000);
    const toast = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('ha-toast').filter(ha.visible).some((t) => ha.deepAll('*', t).concat([t]).map((e) => e.shadowRoot ? e.shadowRoot.textContent || '' : e.textContent || '').join(' ').includes(${JSON.stringify(`Added to ${title}`)})) })`,
      'Wait for the confirmation',
      10_000,
    );
    await capture(ctx, `Added to ${title}`);
    await dialogsSettled(ctx);
    return { device, added: closed.satisfied, toast: toast.satisfied };
  },

  // A fresh load of the dashboard draws a tile for the device.
  async cardForDevice(ctx: VerbContext, body?: { device?: string; title?: string }): Promise<{ device: string; shown: boolean; tiles: string[] }> {
    const device = String(body?.device);
    const { title, path } = dashboardNamed(ctx, String(body?.title));
    await goto(ctx, path, `Open ${title}`);
    const seen = await until<{ tiles: string[] }>(
      ctx,
      `(ha) => {
        ${TILE_INFO}
        const tiles = ha.deepAll('hui-tile-card').filter(ha.visible).map((t) => { const i = ha.deepAll('ha-tile-info', t)[0]; return i ? tileInfo(i).name : ''; });
        return { done: tiles.includes(${JSON.stringify(device)}), tiles };
      }`,
      `Look for ${device} on ${title}`,
      20_000,
    );
    await waitFor(ctx, target('hui-tile-card'), `${device} on ${title}`);
    return { device, shown: seen.satisfied, tiles: seen.data?.tiles ?? [] };
  },

  // --- What a device did lately --------------------------------------------

  // Switch it on and off again from its details, noting when that began so
  // a later step reads exactly these changes.
  async onThenOff(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; on: boolean; off: boolean }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('onThenOff needs the device');
    await openDetailsOf(ctx, device);
    const isOn = await untilState(ctx, device, "stateObj.state === 'on'", `Is ${device} on?`, 500);
    if (isOn.satisfied) await toggleInDetails(ctx, device, 'off');
    ctx.state.set('changesSince', String(await pageNow(ctx)));
    const on = await toggleInDetails(ctx, device, 'on');
    const off = await toggleInDetails(ctx, device, 'off');
    await closeDetails(ctx);
    return { device, on, off };
  },

  async openHistoryInDetails(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; opened: boolean }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('openHistoryInDetails needs the device');
    await openDetailsOf(ctx, device);
    await press(ctx, target(await markIconButton(ctx, 'History', MORE_INFO)), 'Open its history');
    await waitFor(ctx, target('ha-more-info-logbook', { within: MORE_INFO }), 'Wait for its history and activity');
    return { device, opened: true };
  },

  // The Activity list in the details' history: newest first, each row the
  // state and its time. Reads the rows made since the earlier step began.
  async recentChanges(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; rows: string[][]; onThenOff: boolean; timed: boolean }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('recentChanges needs the device');
    const since = Number(remembered(ctx, 'changesSince'));
    const settled = await until<{ rows: string[][] }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${MORE_INFO}')[0];
        const entries = dialog ? ha.deepAll('ha-logbook-entry', dialog).filter(ha.visible) : [];
        const shown = (el) => ha.deepAll('*', el).map((e) => e.shadowRoot).filter(Boolean)
          .flatMap((r) => [...r.children]).map((c) => c.innerText || '').join('\\n')
          .split('\\n').map((s) => s.trim()).filter(Boolean);
        const rows = entries.filter((e) => e.item && e.item.when >= ${since} - 1).map(shown);
        return { done: rows.length >= 2, rows };
      }`,
      'Read the newest activity rows',
      15_000,
    );
    await capture(ctx, `What ${device} did`);
    const rows = settled.data?.rows ?? [];
    const states = rows.map((r) => r[0]);
    const clock = /^\d{1,2}:\d{2}(:\d{2})?( ?[AP]M)?$/i;
    return {
      device,
      rows,
      // Newest first: "Off" on top, the "On" before it underneath.
      onThenOff: states[0] === 'Off' && states[1] === 'On',
      timed: rows.slice(0, 2).every((r) => r.some((line) => clock.test(line))),
    };
  },

  // --- A device's own settings -----------------------------------------------

  // A Toggle helper (Settings > Helpers > Create helper > Toggle), named with
  // a per-run tag and put in the room from its own settings.
  async createToggle(ctx: VerbContext, body?: { name?: string; room?: string }): Promise<{ name: string; created: boolean; room: string; inRoom: boolean }> {
    if (!body?.name || !body.room) throw new Error('createToggle needs the name and the room');
    const { name, created } = await makeToggle(ctx, body.name);
    await openSettingsOf(ctx, name);
    await press(ctx, target(await markIn(ctx, SETTINGS_TAB, 'ha-area-picker', null, 'Find the area field')), 'Open the area picker');
    await pickOption(ctx, body.room);
    await press(ctx, target('ha-button', { text: 'Update', within: SETTINGS_TAB }), 'Press Update');
    const facts = await untilFacts(ctx, name, `fact.room === ${JSON.stringify(body.room)}`);
    await closeDetails(ctx);
    return { name, created, room: facts.room, inRoom: facts.room === body.room };
  },

  // The same Toggle helper, in no room: a switch only this run knows about.
  async createPlainToggle(ctx: VerbContext, body?: { name?: string }): Promise<{ name: string; created: boolean }> {
    if (!body?.name) throw new Error('createPlainToggle needs the name');
    return makeToggle(ctx, body.name);
  },

  async openSettings(ctx: VerbContext, body?: { name?: string }): Promise<{ opened: boolean }> {
    if (!body?.name) throw new Error('openSettings needs the name');
    await openSettingsOf(ctx, toggleNamed(ctx, body.name));
    return { opened: true };
  },

  // Type the new name in the settings form (keeping this run's tag).
  async renameInSettings(ctx: VerbContext, body?: { from?: string; to?: string }): Promise<{ name: string; typed: boolean }> {
    if (!body?.from || !body.to) throw new Error('renameInSettings needs the old and the new name');
    const old = toggleNamed(ctx, body.from);
    const name = `${body.to} ${old.split(' ').pop()}`;
    await type(ctx, target('input', { within: 'ha-input_boolean-form' }), name, 'Type the new name');
    ctx.state.set(`toggle:${body.to}`, name);
    return { name, typed: true };
  },

  async pickIconInSettings(ctx: VerbContext, body?: { icon?: string }): Promise<{ icon: string; picked: boolean }> {
    if (!body?.icon) throw new Error('pickIconInSettings needs the icon');
    await press(ctx, target(await markIn(ctx, SETTINGS_TAB, 'ha-icon-picker', null, 'Find the icon field')), 'Open the icon picker');
    await pickFirstOption(ctx, body.icon);
    const { shown } = await read<{ shown: string }>(
      ctx,
      `(ha) => { const p = ha.deepAll('ha-icon-picker', ha.deepAll('${SETTINGS_TAB}')[0] || document)[0]; return { shown: p ? String(p.value || '') : '' }; }`,
      'Read the icon field',
    );
    ctx.state.set('pickedIcon', body.icon);
    return { icon: shown, picked: shown === body.icon };
  },

  async roomInSettings(ctx: VerbContext, body?: { room?: string }): Promise<{ room: string; picked: boolean }> {
    if (!body?.room) throw new Error('roomInSettings needs the room');
    await press(ctx, target(await markIn(ctx, SETTINGS_TAB, 'ha-area-picker', null, 'Find the area field')), 'Open the area picker');
    await pickOption(ctx, body.room);
    const shown = await areaFieldShows(ctx, SETTINGS_TAB);
    return { room: shown, picked: shown === body.room };
  },

  // Open the Voice assistants page of the settings, then come back to the
  // settings with the header's back button.
  async visitVoiceAndBack(ctx: VerbContext): Promise<{ visited: boolean; back: boolean }> {
    await press(ctx, target('ha-list-item-button', { textIncludes: 'Voice assistants', within: SETTINGS_TAB }), 'Open Voice assistants');
    const visited = await until(ctx, `(ha) => ({ done: ha.deepAll('entity-voice-settings').some(ha.visible) })`, 'Wait for the voice assistants page', 10_000);
    await capture(ctx, 'Voice assistants');
    await press(ctx, target(await markIconButton(ctx, 'Back', MORE_INFO)), 'Go back to the settings');
    const back = await until(ctx, `(ha) => ({ done: ha.deepAll('${SETTINGS_TAB}').some((t) => ha.deepAll('ha-input_boolean-form', t).some(ha.visible)) })`, 'Wait for the settings', 10_000);
    return { visited: visited.satisfied, back: back.satisfied };
  },

  async saveSettings(ctx: VerbContext): Promise<{ saved: boolean }> {
    await press(ctx, target('ha-button', { text: 'Update', within: SETTINGS_TAB }), 'Press Update');
    // Update closes the settings back to the details once Home Assistant saved them.
    const saved = await until(ctx, `(ha) => ({ done: !ha.deepAll('${SETTINGS_TAB}').some(ha.visible) })`, 'Wait for the settings to be saved', 15_000);
    return { saved: saved.satisfied };
  },

  // Home Assistant holds the new name, the icon picked and the room, and
  // Settings > Entities lists the switch under the new name in that room.
  // (Saving a helper's settings closes its details.)
  async settingsTookEffect(ctx: VerbContext, body?: { name?: string; room?: string }): Promise<{ name: string; found: boolean; iconKept: boolean; room: string; inRoom: boolean; listedRow: string[]; listed: boolean }> {
    if (!body?.name || !body.room) throw new Error('settingsTookEffect needs the name and the room');
    const name = toggleNamed(ctx, body.name);
    const icon = remembered(ctx, 'pickedIcon');
    const facts = await untilFacts(ctx, name, `fact.icon === ${JSON.stringify(icon)} && fact.room === ${JSON.stringify(body.room)}`);
    await goto(ctx, '/config/entities', 'Open Settings > Entities');
    const search = target('input', { within: 'ha-input-search' });
    await waitFor(ctx, search, 'Wait for the entity search', 20_000);
    await type(ctx, search, name, `Search for ${name}`);
    const row = await until<{ lines: string[] }>(
      ctx,
      `(ha) => {
        const row = ha.deepAll('div.mdc-data-table__row.clickable').filter(ha.visible).find((r) => (r.innerText || '').split('\\n')[0].trim() === ${JSON.stringify(name)});
        return { done: !!row, lines: row ? (row.innerText || '').split('\\n').map((l) => l.trim()).filter(Boolean) : [] };
      }`,
      `Find ${name} in the list`,
      10_000,
    );
    await capture(ctx, `${name} in Settings > Entities`);
    const lines = row.data?.lines ?? [];
    return { name, found: facts.found, iconKept: facts.icon === icon, room: facts.room, inRoom: facts.room === body.room, listedRow: lines, listed: lines[0] === name && lines.includes(body.room) };
  },

  async roomAfterReload(ctx: VerbContext, body?: { name?: string; room?: string }): Promise<{ name: string; room: string; inRoom: boolean }> {
    if (!body?.name || !body.room) throw new Error('roomAfterReload needs the name and the room');
    const name = toggleNamed(ctx, body.name);
    const facts = await untilFacts(ctx, name, `fact.room === ${JSON.stringify(body.room)}`);
    return { name, room: facts.room, inRoom: facts.room === body.room };
  },

  // The toggle this scenario made goes: its settings > Delete, confirmed.
  async deleteToggle(ctx: VerbContext, body?: { name?: string }): Promise<{ name: string; deleted: boolean }> {
    if (!body?.name) throw new Error('deleteToggle needs the name');
    const name = toggleNamed(ctx, body.name);
    await openSettingsOf(ctx, name);
    await press(ctx, target('ha-button', { text: 'Delete', within: SETTINGS_TAB }), 'Press Delete');
    await press(ctx, target('ha-button', { text: 'Delete', within: 'dialog-box' }), 'Confirm Delete');
    const gone = await until(
      ctx,
      `() => ({ done: !Object.values(document.querySelector('home-assistant').hass.states).some((s) => s.attributes.friendly_name === ${JSON.stringify(name)}) })`,
      `Wait for "${name}" to be gone`,
      15_000,
    );
    return { name, deleted: gone.satisfied };
  },

  // --- What uses a device ---------------------------------------------------

  // An automation, already in the YAML editor (automations driver: createNew,
  // switchToYaml), that turns the device on at sunset. Saved by the
  // automations driver's saveKeepingName.
  async pasteAutomationUsing(ctx: VerbContext, body?: { name?: string; device?: string }): Promise<{ pasted: boolean; name: string }> {
    if (!body?.name || !body.device) throw new Error('pasteAutomationUsing needs the name and the device');
    const name = `${body.name} ${tag()}`;
    const id = await entityIdOf(ctx, body.device);
    const domain = id.split('.')[0];
    await pasteIntoEditorAsYaml(ctx, null, [
      `alias: "${name}"`,
      'description: ""',
      'triggers:',
      '  - trigger: sun',
      '    event: sunset',
      'conditions: []',
      'actions:',
      `  - action: ${domain}.turn_on`,
      '    target:',
      `      entity_id: ${id}`,
      'mode: single',
    ], 'Paste the automation YAML');
    ctx.state.set(`related:automation:${body.name}`, name);
    ctx.state.set('automationName', name);
    return { pasted: true, name };
  },

  // A script, in a new script editor (automations driver: createNewScript),
  // that turns the device off. Saved by the automations driver's saveScript.
  async pasteScriptUsing(ctx: VerbContext, body?: { name?: string; device?: string }): Promise<{ pasted: boolean; name: string }> {
    if (!body?.name || !body.device) throw new Error('pasteScriptUsing needs the name and the device');
    const name = `${body.name} ${tag()}`;
    const id = await entityIdOf(ctx, body.device);
    const domain = id.split('.')[0];
    await pasteIntoEditorAsYaml(ctx, 'ha-script-editor', [
      `alias: "${name}"`,
      'sequence:',
      `  - action: ${domain}.turn_off`,
      '    target:',
      `      entity_id: ${id}`,
      'mode: single',
    ], 'Paste the script YAML');
    ctx.state.set(`related:script:${body.name}`, name);
    return { pasted: true, name };
  },

  // The details' menu > Related.
  async openRelated(ctx: VerbContext): Promise<{ opened: boolean }> {
    await press(ctx, target(await markIconButton(ctx, 'Menu', MORE_INFO)), 'Open the details menu');
    await press(ctx, target('ha-dropdown-item[value="related"]', { within: MORE_INFO }), 'Choose Related');
    await waitFor(ctx, target('ha-related-items', { within: MORE_INFO }), 'Wait for what is related');
    return { opened: true };
  },

  // In the Related view: the item is listed under its kind's heading
  // (Automations, Scripts, Scenes).
  async relatedListed(ctx: VerbContext, body?: { kind?: string; name?: string }): Promise<{ kind: string; name: string; listed: boolean; under: string }> {
    const kind = body?.kind;
    if (!kind || !body?.name || !RELATED_HEADERS[kind]) throw new Error(`relatedListed needs one of ${Object.keys(RELATED_HEADERS).join(', ')} and its name`);
    const name = relatedName(ctx, kind, body.name);
    const settled = await until<{ under: string }>(
      ctx,
      `(ha) => {
        const groups = ha.deepAll('ha-grouped-list', ha.deepAll('ha-related-items')[0] || document).filter(ha.visible);
        const group = groups.find((g) => ha.deepAll('ha-list-item-button', g).some((row) => row.headline === ${JSON.stringify(name)} && ha.visible(row)));
        const under = group ? String(group.header || '') : '';
        return { done: under === ${JSON.stringify(RELATED_HEADERS[kind])}, under };
      }`,
      `Look for "${name}" under ${RELATED_HEADERS[kind]}`,
      10_000,
    );
    await capture(ctx, `${name} among the related items`);
    return { kind, name, listed: settled.satisfied, under: settled.data?.under ?? '' };
  },

  async chooseRelated(ctx: VerbContext, body?: { kind?: string; name?: string }): Promise<{ name: string; chosen: boolean }> {
    if (!body?.kind || !body.name) throw new Error('chooseRelated needs the kind and the name');
    const name = relatedName(ctx, body.kind, body.name);
    const row = await markOne(
      ctx,
      `(ha) => ha.deepAll('ha-list-item-button', ha.deepAll('ha-related-items')[0] || document).filter(ha.visible).filter((row) => row.headline === ${JSON.stringify(name)})`,
      `Find "${name}"`,
    );
    await press(ctx, target(row), `Choose "${name}"`);
    return { name, chosen: true };
  },

  // The details dialog now shows the chosen automation, script or scene.
  async detailsShow(ctx: VerbContext, body?: { kind?: string; name?: string }): Promise<{ name: string; shown: boolean; title: string }> {
    if (!body?.kind || !body.name) throw new Error('detailsShow needs the kind and the name');
    const name = relatedName(ctx, body.kind, body.name);
    const settled = await until<{ title: string }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${MORE_INFO}').find((d) => ha.deepAll('ha-more-info-info', d).some(ha.visible));
        const main = dialog ? ha.deepAll('p.main', dialog)[0] : null;
        const title = main ? (main.innerText || '').trim() : '';
        return { done: title === ${JSON.stringify(name)}, title };
      }`,
      `Wait for the details of "${name}"`,
      10_000,
    );
    await capture(ctx, `Details of ${name}`);
    return { name, shown: settled.satisfied, title: settled.data?.title ?? '' };
  },

  async openFullHistory(ctx: VerbContext): Promise<{ path: string; opened: boolean }> {
    const link = await markOne(
      ctx,
      `(ha) => ha.deepAll('ha-more-info-history', ha.deepAll('${MORE_INFO}')[0] || document).flatMap((h) => ha.deepAll('a', h)).filter(ha.visible).filter((a) => (a.innerText || '').trim() === 'Show more')`,
      'Find Show more under the history chart',
    );
    await press(ctx, target(link), 'Open the full history');
    const opened = await until<{ path: string }>(ctx, `(ha) => ({ done: location.pathname === '/history' && ha.deepAll('ha-panel-history').some(ha.visible), path: location.pathname })`, 'Wait for History', 15_000);
    return { path: opened.data?.path ?? '', opened: opened.satisfied };
  },
};

export const verbsMeta = {
  openDetails: { title: "Open a device's details" },
  vacuumBattery: { title: "Give the vacuum's device a battery reading" },
  batteryInDetails: { title: 'Read the battery in the details' },
  removeVacuumBattery: { title: 'Remove the battery reading again' },
  addToDashboardFromDetails: { title: 'Add the device to a dashboard from its details' },
  cardForDevice: { title: 'Look for the device on the dashboard' },
  ensureRoom: { title: 'Make sure the device is in the room' },
  restoreRoom: { title: 'Put the device back in its room' },
  knowsDevice: { title: 'Look the device up' },
  turnOnFromDetails: { title: 'Turn it on from its details' },
  dimFromDetails: { title: 'Set its brightness from its details' },
  colorFromDetails: { title: 'Pick its color on the wheel' },
  setTargetFromDetails: { title: 'Set the thermostat from its details' },
  ensureVacuumDocked: { title: 'Make sure the vacuum is docked' },
  vacuumCommands: { title: 'Read the vacuum commands' },
  startVacuum: { title: 'Start the vacuum' },
  onThenOff: { title: 'Switch it on, then off' },
  openHistoryInDetails: { title: 'Open its history from its details' },
  recentChanges: { title: 'Read what it did lately' },
  openFullHistory: { title: 'Open the full history' },
  createToggle: { title: 'Make a toggle in a room' },
  createPlainToggle: { title: 'Make a toggle' },
  openSettings: { title: 'Open its settings from its details' },
  renameInSettings: { title: 'Type a new name' },
  pickIconInSettings: { title: 'Pick an icon' },
  roomInSettings: { title: 'Pick a room' },
  visitVoiceAndBack: { title: 'Visit Voice assistants and come back' },
  saveSettings: { title: 'Save the settings' },
  settingsTookEffect: { title: 'Read what Home Assistant saved' },
  roomAfterReload: { title: 'Read the room after a reload' },
  deleteToggle: { title: 'Delete the toggle' },
  pasteAutomationUsing: { title: 'Write an automation that uses the device' },
  pasteScriptUsing: { title: 'Write a script that uses the device' },
  openRelated: { title: 'Open what is related' },
  relatedListed: { title: 'Look for it among the related items' },
  chooseRelated: { title: 'Choose a related item' },
  detailsShow: { title: 'Read whose details are open' },
};
