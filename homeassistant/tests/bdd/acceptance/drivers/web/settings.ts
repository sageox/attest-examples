import { randomBytes } from 'node:crypto';

import type { VerbContext } from '@sageox/attest';

import type { HaTarget, HaUiAction } from '../../../executors/ha-ui.js';
import { DASHBOARD_PATH, capture, goto, paste, press, read, target, type, until as homeUntil, waitFor, waitForPath } from './home.js';

// Settings: organizing and administering a home. One module for the whole
// Settings area so the shared plumbing below (unique names, optional waits,
// labelled icon buttons) ships in the same bundle as the verbs that use it:
// Attest only bundles modules that export `verbs`.
//
// Scenarios share the `ready` instance and run concurrently, so everything a
// scenario creates carries a short random tag, and the scenarios that act on
// demo devices each own a different device (see the feature files).

// --- Shared plumbing -------------------------------------------------------

/** A per-run name: the step's words plus a short tag, so leftovers never satisfy a check. */
export function unique(name: string): string {
  return `${name} ${randomBytes(2).toString('hex')}`;
}

/** HA's own slug rule for entity IDs: lowercase, runs of anything else become one underscore. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function required(value: string | undefined, what: string): string {
  if (!value) throw new Error(`missing ${what}: the step must supply it as a quoted value`);
  return value;
}

export function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`no ${what} recorded: an earlier step must create it first`);
  return value;
}

/**
 * Wait for a control without failing the verb: true once it is on screen,
 * false after the budget. For screens that legitimately differ by state (a
 * first-time wizard, a picker that only appears with choices).
 */
export async function present(ctx: VerbContext, control: HaTarget, label: string, timeoutMs: number): Promise<boolean> {
  const action: HaUiAction = { executor: 'ha-ui', kind: 'wait', payload: { target: control, timeoutMs, label } };
  const outcome = await ctx.dispatch(action);
  return outcome.status === 'completed';
}

/**
 * Press a control that CSS alone cannot single out (an icon button whose
 * label is a property, one switch among identical rows). `finder` is
 * page-side source, `(ha) => Element | null`; the found element is tagged
 * with a marker attribute and then pressed with trusted input, so the press
 * itself still goes through the real mouse path.
 */
export async function pressFound(ctx: VerbContext, finder: string, label: string): Promise<void> {
  const marker = randomBytes(3).toString('hex');
  const { found } = await read<{ found: boolean }>(
    ctx,
    `(ha) => {
      const element = (${finder})(ha);
      if (!element) return { found: false };
      element.setAttribute('data-attest-target', ${JSON.stringify(marker)});
      return { found: true };
    }`,
    `Find: ${label}`,
  );
  if (!found) throw new Error(`${label}: nothing on screen matched`);
  await press(ctx, target(`[data-attest-target="${marker}"]`), label);
}

/**
 * A target for the text field whose label is `label` inside `within`, when
 * the form has several (a floor's name and its level). The field is tagged
 * with a marker attribute so trusted typing can find it.
 */
export async function fieldLabeled(ctx: VerbContext, within: string, label: string): Promise<HaTarget> {
  const marker = randomBytes(3).toString('hex');
  const { found } = await read<{ found: boolean }>(
    ctx,
    `(ha) => {
      const scope = ha.deepAll(${JSON.stringify(within)})[0];
      const field = scope ? ha.deepAll('ha-input', scope).filter(ha.visible).find((f) => String(f.label || '').replace(/\\*$/, '').trim() === ${JSON.stringify(label)}) : undefined;
      const input = field ? ha.deepAll('input', field).find(ha.visible) : undefined;
      if (!input) return { found: false };
      input.setAttribute('data-attest-field', ${JSON.stringify(marker)});
      return { found: true };
    }`,
    `Find the ${label} field`,
  );
  if (!found) throw new Error(`no "${label}" field in ${within}`);
  return target(`input[data-attest-field="${marker}"]`);
}

/** Finder source for a visible icon button whose accessible label starts with `prefix`. */
export function iconButton(prefix: string, within: string): string {
  return `(ha) => {
    const scope = ha.deepAll(${JSON.stringify(within)})[0];
    return scope ? ha.deepAll('ha-icon-button', scope).filter(ha.visible)
      .find((b) => String(b.label || '').startsWith(${JSON.stringify(prefix)})) ?? null : null;
  }`;
}

/**
 * Wait for a condition that no single control expresses (a reply finished
 * streaming, something disappeared). `condition` is page-side source,
 * `(ha) => string | null`; a page-side timer re-checks it and, once it holds,
 * records the answer on <body>, which the ha-ui wait can see. Returns the
 * recorded answer, or null if it never held within the budget.
 */
async function until(ctx: VerbContext, condition: string, label: string, timeoutMs: number): Promise<string | null> {
  const key = `attest${randomBytes(3).toString('hex')}`;
  await read(
    ctx,
    `(ha) => {
      const check = ${condition};
      const timer = setInterval(() => {
        const answer = check(ha);
        if (answer === null || answer === undefined) return;
        document.body.dataset[${JSON.stringify(key)}] = String(answer);
        clearInterval(timer);
      }, 100);
      setTimeout(() => clearInterval(timer), ${timeoutMs});
      return {};
    }`,
    `Watch: ${label}`,
  );
  const attribute = `data-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
  if (!(await present(ctx, target(`body[${attribute}]`), label, timeoutMs))) return null;
  const { answer } = await read<{ answer: string }>(
    ctx,
    `() => ({ answer: document.body.dataset[${JSON.stringify(key)}] ?? '' })`,
    `Read: ${label}`,
  );
  return answer;
}

// Page-side: is any picker's search popover open on screen?
const PICKER_OPEN = `(ha) => ha.deepAll('ha-picker-combo-box').some((box) => ha.deepAll('input', box).some(ha.visible))`;

/**
 * Pick one option in the search popover the last press opened. A form can
 * hold several pickers, each with its own popover, so the open one is tagged
 * and every later target is scoped to it. Returns false when the popover
 * closed before the option could be taken; nothing was chosen then.
 */
export async function pickFromOpenPicker(ctx: VerbContext, option: string, what: string): Promise<boolean> {
  const marker = randomBytes(3).toString('hex');
  // A popover that is replaced while it opens is not the one a person types
  // into; only one that stays the same element for half a second is.
  const opened = await until(
    ctx,
    `(ha) => {
      const box = ha.deepAll('ha-picker-combo-box').find((b) => ha.deepAll('input', b).some(ha.visible));
      const seen = window.__attestPickerSeen;
      if (!box || !seen || seen.box !== box) {
        window.__attestPickerSeen = box ? { box, at: Date.now() } : null;
        return null;
      }
      if (Date.now() - seen.at < 500) return null;
      window.__attestPickerSeen = null;
      box.setAttribute('data-attest-picker', ${JSON.stringify(marker)});
      return 'open';
    }`,
    `Wait for the ${what} search`,
    10_000,
  );
  if (!opened) return false;
  const within = `ha-picker-combo-box[data-attest-picker="${marker}"]`;
  const choice = target('ha-list-item-option', { text: option, within });
  // Pick straight from the list when it is already showing; search only when
  // the list is too long to show it.
  if (!(await present(ctx, choice, `Look for ${option} in the list`, 1_000))) {
    try {
      await type(ctx, target('input', { within }), option, `Search for ${option}`);
    } catch {
      return false;
    }
    if (!(await present(ctx, choice, `Find ${option} in the results`, 5_000))) return false;
  }
  await press(ctx, choice, `Pick ${option}`);
  // The popover closes once the choice is taken; the next picker must not
  // find this one still on screen.
  await until(ctx, `(ha) => ((${PICKER_OPEN})(ha) ? null : 'closed')`, `Wait for the ${what} search to close`, 10_000);
  return true;
}

/** The text a more-info dialog shows as the entity's current state ("Off", "71%"). */
export async function moreInfoState(ctx: VerbContext, entityId: string): Promise<string> {
  await goto(ctx, `/config/entities?more-info-entity-id=${entityId}`, `Open ${entityId}`);
  await waitFor(ctx, target('p.state', { within: 'ha-more-info-state-header' }), `Wait for the state of ${entityId}`);
  const { state } = await read<{ state: string }>(
    ctx,
    `(ha) => ({ state: ha.text(ha.deepAll('p.state', ha.deepAll('ha-more-info-state-header')[0] ?? document).find(ha.visible) ?? document.createElement('p')) })`,
    `Read the state of ${entityId}`,
  );
  return state;
}

/** The entity ID of the entity a person sees under this name. */
export async function entityIdFor(ctx: VerbContext, name: string): Promise<string> {
  const { entityId } = await read<{ entityId: string | null }>(
    ctx,
    `(ha) => {
      const hass = document.querySelector('home-assistant').hass;
      const match = Object.values(hass.states).find((s) => s.attributes.friendly_name === ${JSON.stringify(name)});
      return { entityId: match ? match.entity_id : null };
    }`,
    `Look up "${name}"`,
  );
  if (!entityId) throw new Error(`no entity is shown as "${name}"`);
  return entityId;
}

/** Open a helper from a freshly loaded Helpers list, the way a person does, and read its state. */
export async function openHelper(ctx: VerbContext, name: string): Promise<string> {
  await goto(ctx, '/config/helpers', 'Open Helpers');
  const row = target('.mdc-data-table__row', { textIncludes: name, within: 'ha-config-helpers' });
  await waitFor(ctx, row, `Find ${name}`, 15_000);
  await press(ctx, row, `Open ${name}`);
  const state = target('p.state', { within: 'ha-more-info-state-header' });
  await waitFor(ctx, state, `Wait for the state of ${name}`);
  const { text } = await read<{ text: string }>(
    ctx,
    `(ha) => ({ text: ha.text(ha.deepAll('p.state', ha.deepAll('ha-more-info-state-header')[0] ?? document).find(ha.visible) ?? document.createElement('p')) })`,
    `Read the state of ${name}`,
  );
  return text;
}

/**
 * Perform an action from Settings > Tools > Actions in YAML mode, the way a
 * person tests one. Scenarios use it only to stand in for something outside
 * the house (a phone reporting where it is) or for acting on a whole label or
 * floor, which is what Actions is for. Returns whether HA accepted it.
 */
export async function performAction(ctx: VerbContext, yaml: string, label: string): Promise<{ performed: boolean; error: string }> {
  await goto(ctx, '/config/tools/action', 'Open Settings > Tools > Actions');
  const editor = target('.cm-content', { within: 'ha-code-editor' });
  if (!(await present(ctx, editor, 'Look for the YAML editor', 3_000))) {
    await press(ctx, target('ha-button', { text: 'YAML mode' }), 'Switch to YAML mode');
    await waitFor(ctx, editor, 'Wait for the YAML editor');
  }
  await paste(ctx, editor, yaml, label);
  await press(ctx, target('ha-progress-button', { textIncludes: 'Perform action' }), 'Press Perform action');
  // The button shows a check when HA accepted the call; an error shows as an
  // alert under it. Either is the answer.
  const outcome = await homeUntil<{ done: boolean; performed: boolean; error: string }>(
    ctx,
    `(ha) => {
      const button = ha.deepAll('ha-progress-button').find((b) => ha.visible(b) && ha.text(b).includes('Perform action'));
      // ha-progress-button keeps its outcome in _result for ~2 s: what the
      // check mark or the red cross on the button shows.
      const result = button ? button._result : undefined;
      const alert = ha.deepAll('ha-alert[alert-type="error"]').filter(ha.visible).map((a) => (${TEXT})(a)).find(Boolean) ?? '';
      return { done: !!result || alert !== '', performed: result === 'success' && alert === '', error: alert || (result === 'error' ? 'the action failed' : '') };
    }`,
    'Wait for Home Assistant to perform it',
    10_000,
  );
  await capture(ctx, 'After performing the action');
  return { performed: outcome.data?.performed === true, error: outcome.data?.error ?? '' };
}

/**
 * Wait until a dialog has closed. HA dialogs keep a browser-history entry and
 * step back when they close, so navigating before that lands lets the
 * step-back undo the next page.
 */
export async function dialogClosed(ctx: VerbContext, dialog: string, label = 'Wait for the dialog to close'): Promise<boolean> {
  const closed = await homeUntil(
    ctx,
    `(ha) => {
      const host = ha.deepAll(${JSON.stringify(dialog)})[0];
      const open = !!host && ha.deepAll('ha-dialog, ha-adaptive-dialog, wa-dialog', host).some((d) => d.open === true || ha.visible(d));
      return { done: !open && !String(history.state && JSON.stringify(history.state)).includes('dialog') };
    }`,
    label,
    10_000,
  );
  return closed.satisfied;
}

/**
 * Save a new automation from YAML, the way an owner pastes one: Automations >
 * Create automation > Create new automation > Edit in YAML, paste, Save.
 * The YAML names itself (`alias:`), so HA saves without asking for a name.
 * Returns the saved automation's id from the editor's address.
 */
export async function createAutomationFromYaml(ctx: VerbContext, yaml: string): Promise<{ saved: boolean; id: string | null }> {
  await goto(ctx, '/config/automation/dashboard', 'Open Automations');
  await press(ctx, target('ha-button', { text: 'Create automation', within: 'ha-automation-picker' }), 'Press Create automation');
  const scratch = target('ha-list-item', { textIncludes: 'Create new automation', within: 'ha-dialog-new-automation' });
  await waitFor(ctx, scratch, 'Wait for the new automation dialog');
  await press(ctx, scratch, 'Start from scratch');
  await waitForPath(ctx, '/config/automation/edit/new$', 'Wait for the empty editor', 10_000);
  await press(ctx, target('ha-icon-button[aria-haspopup="menu"]', { within: 'ha-automation-editor' }), 'Open the editor menu');
  await press(ctx, target('ha-dropdown-item[value="toggle_yaml_mode"]'), 'Choose Edit in YAML');
  const editor = target('.cm-content', { within: 'ha-code-editor' });
  await waitFor(ctx, editor, 'Wait for the YAML editor');
  await paste(ctx, editor, yaml, 'Paste the automation');
  await press(ctx, target('ha-button[slot="fab"]', { within: 'ha-automation-editor' }), 'Press Save');
  const saved = await waitForPath(ctx, '/config/automation/edit/\\d+$', 'Wait for the save', 10_000);
  const { path } = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Read the saved address');
  return { saved, id: saved ? (path.split('/').pop() ?? null) : null };
}

/** Open a backup's details from a freshly loaded backup list. */
async function openBackup(ctx: VerbContext, name: string): Promise<void> {
  await goto(ctx, '/config/backup/backups', 'Open My backups');
  const row = target('.mdc-data-table__row', { textIncludes: name, within: 'ha-config-backup-backups' });
  await waitFor(ctx, row, 'Find the backup', 15_000);
  await press(ctx, row, 'Open the backup');
  await waitFor(ctx, target('*', { text: 'Locations', within: 'ha-config-backup-details' }), 'Wait for the backup details', 15_000);
}

// Page-side source: the text a person reads in an element, in reading order,
// through shadow roots and slots. innerText stops at a shadow host, and
// per-element text runs lose the order of "Requires Home Assistant <b>2025.10</b>
// or newer". Hidden parts are skipped; whitespace runs, including the no-break
// spaces HA puts in "Home Assistant", become one plain space.
// --- Data tables: Devices, Entities, Automations ... -------------------------
//
// Every list under Settings is the same data table: a filter pane (closed on a
// narrow window, opened by its Filters chip), one expandable section per
// filter, and rows read by column header. HA keeps the search, filters and
// grouping in the page address, which is what brings them back after a
// person navigates away.

/**
 * Tick one item in a filter section: opens the pane and the section only if
 * they are closed (pressing an open section's header would close it).
 */
export async function tickFilter(ctx: VerbContext, filterTag: string, header: string, itemCss: string, itemText: string): Promise<void> {
  const item = target(itemCss, { text: itemText, within: filterTag });
  if (await present(ctx, item, `Look for ${itemText} in the ${header} filter`, 1_500)) {
    await press(ctx, item, `Choose ${itemText}`);
    return;
  }
  const head = target('div.header', { textIncludes: header, within: filterTag });
  if (!(await present(ctx, head, 'Look for the filter pane', 1_500))) await press(ctx, target('ha-filter-pane-chip'), 'Open the filters');
  await press(ctx, head, `Open the ${header} filter`);
  await press(ctx, item, `Choose ${itemText}`);
}

/** Page-side source: `(ha) => rows | null`, each row's text by column header, for the table on `pageTag`. */
export function tableRows(pageTag: string): string {
  return `(ha) => {
    const page = ha.deepAll(${JSON.stringify(pageTag)})[0];
    if (!page || !ha.visible(page)) return null;
    const headers = ha.deepAll('.mdc-data-table__header-cell', page).map((h) => ha.text(h));
    return ha.deepAll('.mdc-data-table__row', page).filter(ha.visible)
      .map((r) => [...r.querySelectorAll('.mdc-data-table__cell')])
      .filter((cells) => cells.length > 1)
      .map((cells) => Object.fromEntries(headers.map((h, i) => [h, cells[i] ? ha.text(cells[i]) : ''])));
  }`;
}

/** Page-side source: the value a filter component holds (an array, or an object of arrays). */
export function filterValue(filterTag: string): string {
  return `((ha) => { const f = ha.deepAll(${JSON.stringify(filterTag)})[0]; return f && f.value ? f.value : null; })`;
}

/** Leave a list for another tab of the same page, then come back to it by its tab. */
export async function awayAndBack(ctx: VerbContext, away: { href: string; landmark: string }, back: { href: string; landmark: string }): Promise<boolean> {
  await press(ctx, target(`a[href="${away.href}"]`), 'Go to another tab');
  // The other page may be empty (no scenes yet) and draw no table at all.
  await waitFor(ctx, target(away.landmark), 'Wait for that page', 20_000);
  await press(ctx, target(`a[href="${back.href}"]`), 'Come back to the list');
  await waitFor(ctx, target('ha-data-table', { within: back.landmark }), 'Wait for the list', 20_000);
  return true;
}

export const TEXT = `(el) => {
  const walk = (node) => {
    if (node.nodeType === 3) return node.textContent;
    if (node.nodeType === 11) return [...node.childNodes].map(walk).join(' ');
    if (node.nodeType !== 1 || ['STYLE', 'SCRIPT', 'TEMPLATE'].includes(node.tagName)) return '';
    if (node.tagName === 'SLOT') {
      const assigned = node.assignedNodes({ flatten: true });
      return (assigned.length ? assigned : [...node.childNodes]).map(walk).join(' ');
    }
    if (!node.checkVisibility({ visibilityProperty: true })) return '';
    return node.shadowRoot ? walk(node.shadowRoot) : [...node.childNodes].map(walk).join(' ');
  };
  return walk(el).replace(/\\s+/g, ' ').trim();
}`;

// A text field. ha-ui matches CSS inside each shadow root separately, so a
// field is targeted as a bare input within its dialog, minus the checkbox
// inputs that HA switches render alongside it.
export const TEXT_INPUT = 'input:not([type="checkbox"]):not([type="file"]):not([type="radio"])';

// The demo sensor the naming scenario renames. Its entity ID is the stable
// handle: the scenario's own point is that renaming never changes it.
const BATTERY_ENTITY = 'sensor.carbon_dioxide_battery';

// --- Verbs -----------------------------------------------------------------

export const verbs = {
  // Integrations: add one through its config flow.

  async addLocalTodoList(ctx: VerbContext, body?: { name?: string }): Promise<{ created: boolean; confirmation: string; confirmedByName: boolean; name: string }> {
    const name = unique(required(body?.name, 'list name'));
    ctx.state.set('todoListName', name);
    await goto(ctx, '/config/integrations/dashboard', 'Open Integrations');
    await press(ctx, target('ha-button', { text: 'Add integration', within: 'ha-config-integrations-dashboard' }), 'Press Add integration');
    const search = target(TEXT_INPUT, { within: 'dialog-add-integration' });
    await waitFor(ctx, search, 'Wait for the brand search');
    await type(ctx, search, 'Local to-do', 'Search for Local to-do');
    await press(ctx, target('button', { text: 'Local to-do', within: 'dialog-add-integration' }), 'Choose Local to-do');
    await waitFor(ctx, target('input#todo_list_name', { within: 'dialog-data-entry-flow' }), 'Wait for the setup form');
    await type(ctx, target('input#todo_list_name', { within: 'dialog-data-entry-flow' }), name, 'Name the list');
    await press(ctx, target('ha-button', { text: 'Create', within: 'dialog-data-entry-flow' }), 'Press Create');
    await waitFor(ctx, target('ha-button', { text: 'Finish', within: 'dialog-data-entry-flow' }), 'Wait for the success screen', 20_000);
    const { confirmation } = await read<{ confirmation: string }>(
      ctx,
      `(ha) => {
        const flow = ha.deepAll('dialog-data-entry-flow')[0];
        const step = ha.deepAll('step-flow-create-entry', flow ?? document)[0];
        return { confirmation: step ? (${TEXT})(step) : '' };
      }`,
      'Read the success message',
    );
    await press(ctx, target('ha-button', { text: 'Finish', within: 'dialog-data-entry-flow' }), 'Press Finish');
    const created = await waitForPath(ctx, '/config/integrations/integration/local_todo', 'Land on the integration page', 10_000);
    return { created, confirmation, confirmedByName: confirmation.includes(name), name };
  },

  async todoListAvailable(ctx: VerbContext): Promise<{ entryListed: boolean; listInTodo: boolean }> {
    const name = remembered(ctx, 'todoListName', 'to-do list');
    await goto(ctx, '/config/integrations/integration/local_todo', 'Open the Local to-do integration');
    const entryListed = await present(ctx, target('*', { text: name, within: 'ha-config-integration-page' }), 'Find the new entry', 10_000);
    await capture(ctx, 'The integration entries');
    await goto(ctx, '/todo', 'Open To-do lists');
    const listInTodo = await present(ctx, target('ha-dropdown-item', { text: name, within: 'ha-panel-todo' }), 'Find the new list', 10_000);
    if (listInTodo) await press(ctx, target('ha-dropdown-item', { text: name, within: 'ha-panel-todo' }), 'Open the new list');
    await capture(ctx, 'The new to-do list');
    return { entryListed, listInTodo };
  },

  // Devices and entities: name a thing once, and its context follows.

  async findAirSensor(ctx: VerbContext): Promise<{ found: boolean; deviceName: string }> {
    await goto(ctx, '/config/devices/dashboard', 'Open Devices');
    await waitFor(ctx, target('ha-data-table', { within: 'ha-config-devices-dashboard' }), 'Wait for the device list');
    const device = await read<{ id: string | null; name: string }>(
      ctx,
      `(ha) => {
        const hass = document.querySelector('home-assistant').hass;
        const entity = hass.entities[${JSON.stringify(BATTERY_ENTITY)}];
        const device = entity ? hass.devices[entity.device_id] : undefined;
        return { id: device ? device.id : null, name: device ? (device.name_by_user || device.name) : '' };
      }`,
      'Find the air sensor device',
    );
    if (!device.id) return { found: false, deviceName: '' };
    ctx.state.set('airDeviceId', device.id);
    return { found: true, deviceName: device.name };
  },

  async nameEntity(ctx: VerbContext, body?: { name?: string }): Promise<{ saved: boolean; name: string }> {
    const name = unique(required(body?.name, 'entity name'));
    ctx.state.set('airEntityName', name);
    await goto(ctx, `/config/entities?more-info-entity-id=${BATTERY_ENTITY}&more-info-view=settings`, 'Open the battery reading settings');
    const field = target('input', { within: 'ha-input.name' });
    await waitFor(ctx, field, 'Wait for the name field');
    await type(ctx, field, name, 'Type the new name');
    await press(ctx, target('ha-button', { text: 'Update', within: 'entity-registry-settings' }), 'Press Update');
    // Reopen the reading: the new name must come back from Home Assistant.
    await goto(ctx, `/config/entities?more-info-entity-id=${BATTERY_ENTITY}`, 'Reopen the battery reading');
    const saved = await present(ctx, target('*', { text: name, within: 'ha-more-info-dialog' }), 'Find the new name', 10_000);
    await capture(ctx, 'The renamed reading');
    return { saved, name };
  },

  async renameDevice(ctx: VerbContext, body?: { name?: string }): Promise<{ saved: boolean; askedAboutEntityIds: boolean; name: string }> {
    const name = unique(required(body?.name, 'device name'));
    ctx.state.set('airDeviceName', name);
    const deviceId = remembered(ctx, 'airDeviceId', 'air sensor device');
    await goto(ctx, `/config/devices/device/${deviceId}`, 'Open the air sensor');
    await waitFor(ctx, target('ha-icon-button#edit-settings-button', { within: 'ha-config-device-page' }), 'Wait for the air sensor', 20_000);
    await press(ctx, target('ha-icon-button#edit-settings-button', { within: 'ha-config-device-page' }), 'Open the device settings');
    const field = target(TEXT_INPUT, { within: 'dialog-device-registry-detail' });
    await waitFor(ctx, field, 'Wait for the device name field');
    await type(ctx, field, name, 'Type the new device name');
    await press(ctx, target('ha-button', { text: 'Update', within: 'dialog-device-registry-detail' }), 'Press Update');
    // Older releases asked whether to rename entity IDs too. The scenario
    // keeps them (automations depend on them), so if asked, decline.
    const askedAboutEntityIds = await present(ctx, target('ha-button[slot="secondaryAction"]', { within: 'dialog-box' }), 'Check for an entity ID question', 2_000);
    if (askedAboutEntityIds) await press(ctx, target('ha-button[slot="secondaryAction"]', { within: 'dialog-box' }), 'Keep the entity IDs');
    const saved = await present(ctx, target('*', { text: name, within: 'ha-config-device-page' }), 'Wait for the new device name', 10_000);
    return { saved, askedAboutEntityIds, name };
  },

  async readingShownWithContext(ctx: VerbContext): Promise<{
    devicePageLists: boolean;
    historyShows: boolean;
    moreInfoShows: boolean;
    shownAs: string;
  }> {
    const device = remembered(ctx, 'airDeviceName', 'device name');
    const entity = remembered(ctx, 'airEntityName', 'entity name');
    const deviceId = remembered(ctx, 'airDeviceId', 'air sensor device');

    // A fresh page load for every view: the names must come from Home
    // Assistant, not from what the editor still had in memory.
    await goto(ctx, `/config/devices/device/${deviceId}`, 'Reopen the device');
    const devicePageLists = await present(ctx, target('*', { text: entity, within: 'ha-config-device-page' }), 'Find the reading on its device', 10_000);
    await capture(ctx, 'The renamed device');

    await goto(ctx, `/history?entity_id=${BATTERY_ENTITY}`, 'Open its history');
    await waitFor(ctx, target('*', { textIncludes: entity, within: 'state-history-charts' }), 'Wait for the history chart', 15_000);
    const pattern = `^${device.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\S?\\s*${entity.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`;
    const history = await read<{ labels: string[]; matches: boolean }>(
      ctx,
      `(ha) => {
        const panel = ha.deepAll('ha-panel-history')[0];
        const labels = panel ? ha.deepAll('*', panel).filter(ha.visible).map(ha.text).filter((t) => t && t.length < 120 && !t.includes('\\n')) : [];
        const re = new RegExp(${JSON.stringify(pattern)});
        return { labels: [...new Set(labels)].slice(0, 40), matches: labels.some((t) => re.test(t)) };
      }`,
      'Read the chart legend',
    );

    await goto(ctx, `/config/entities?more-info-entity-id=${BATTERY_ENTITY}`, 'Open the reading itself');
    await waitFor(ctx, target('*', { text: entity, within: 'ha-more-info-dialog' }), 'Wait for its details');
    const { header } = await read<{ header: string }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('ha-more-info-dialog')[0];
        // The header names the device above the reading's own name.
        const headerEl = dialog ? ha.deepAll('ha-dialog-header', dialog).find(ha.visible) : undefined;
        return { header: headerEl ? (${TEXT})(headerEl) : '' };
      }`,
      'Read the details header',
    );
    await capture(ctx, 'The reading details');
    const moreInfoShows = header.includes(device) && header.includes(entity) && header.indexOf(device) < header.lastIndexOf(entity);
    return {
      devicePageLists,
      historyShows: history.matches,
      moreInfoShows,
      shownAs: history.labels.find((t) => t.startsWith(device)) ?? header,
    };
  },

  async readingEntityId(ctx: VerbContext): Promise<{ entityId: string; kept: boolean }> {
    await goto(ctx, `/config/entities?more-info-entity-id=${BATTERY_ENTITY}&more-info-view=settings`, 'Open the reading settings');
    const field = target('input', { within: 'ha-input.entityId' });
    await waitFor(ctx, field, 'Wait for its entity ID');
    const { objectId } = await read<{ objectId: string }>(
      ctx,
      `(ha) => { const id = ha.deepAll('input', ha.deepAll('ha-input.entityId')[0] ?? document.createElement('div')).find(ha.visible); return { objectId: id ? id.value : '' }; }`,
      'Read its entity ID',
    );
    const entityId = `sensor.${objectId}`;
    return { entityId, kept: entityId === BATTERY_ENTITY };
  },

  // Areas: put each device in the room it is really in.

  async createArea(ctx: VerbContext, body?: { name?: string }): Promise<{ created: boolean; name: string }> {
    const name = unique(required(body?.name, 'room name'));
    ctx.state.set('areaName', name);
    await goto(ctx, '/config/areas/dashboard', 'Open Areas');
    await press(ctx, target('ha-button', { text: 'Add', within: 'ha-config-areas-dashboard' }), 'Press Add');
    await press(ctx, target('ha-dropdown-item', { text: 'Create area' }), 'Choose Create area');
    const field = target(TEXT_INPUT, { within: 'dialog-area-registry-detail' });
    await waitFor(ctx, field, 'Wait for the area form');
    await type(ctx, field, name, 'Name the room');
    await press(ctx, target('ha-button', { text: 'Create', within: 'dialog-area-registry-detail' }), 'Press Create');
    const created = await present(ctx, target('*', { text: name, within: 'ha-config-areas-dashboard' }), 'Find the new room', 10_000);
    // HA dialogs keep a browser-history entry and step back when they close;
    // leaving before that lands would let the step-back undo the next page.
    await until(
      ctx,
      `(ha) => (ha.deepAll('input', ha.deepAll('dialog-area-registry-detail')[0] ?? document.createElement('div')).some(ha.visible) ? null : 'closed')`,
      'Wait for the area form to close',
      10_000,
    );
    return { created, name };
  },

  async moveDeviceToArea(ctx: VerbContext, body?: { device?: string }): Promise<{ moved: boolean }> {
    const device = required(body?.device, 'device name');
    const area = remembered(ctx, 'areaName', 'room');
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
    ctx.state.set('movedDeviceId', id);
    ctx.state.set('movedDeviceName', device);
    await goto(ctx, `/config/devices/device/${id}`, `Open ${device}`);
    await waitFor(ctx, target('ha-icon-button#edit-settings-button', { within: 'ha-config-device-page' }), `Wait for ${device}`, 20_000);
    await press(ctx, target('ha-icon-button#edit-settings-button', { within: 'ha-config-device-page' }), 'Open the device settings');
    await press(ctx, target('ha-combo-box-item', { textIncludes: 'Area', within: 'dialog-device-registry-detail' }), 'Open the area picker');
    if (!(await pickFromOpenPicker(ctx, area, 'area'))) throw new Error(`the area picker closed before "${area}" could be chosen`);
    await press(ctx, target('ha-button', { text: 'Update', within: 'dialog-device-registry-detail' }), 'Press Update');
    const moved = await present(ctx, target('*', { textIncludes: area, within: 'ha-config-device-page' }), 'Wait for the room on the device page', 10_000);
    return { moved };
  },

  async deviceInArea(ctx: VerbContext): Promise<{ roomListsDevice: boolean; deviceShowsRoom: boolean; controlsInRoom: boolean }> {
    const area = remembered(ctx, 'areaName', 'room');
    const device = remembered(ctx, 'movedDeviceName', 'moved device');
    const deviceId = remembered(ctx, 'movedDeviceId', 'moved device');
    await goto(ctx, '/config/areas/dashboard', 'Open Areas');
    await press(ctx, target('a', { textIncludes: area, within: 'ha-config-areas-dashboard' }), 'Open the room');
    const roomListsDevice = await present(ctx, target('*', { text: device, within: 'ha-config-area-page' }), 'Find the device in the room', 10_000);
    await capture(ctx, 'The room');
    await goto(ctx, `/config/devices/device/${deviceId}`, 'Reopen the device');
    const deviceShowsRoom = await present(ctx, target('*', { textIncludes: area, within: 'ha-config-device-page' }), 'Find the room on the device', 10_000);
    // Its entities follow the device's room unless given one of their own.
    await goto(ctx, `/config/entities?search=${encodeURIComponent(device)}`, 'Open its entities');
    const controlsInRoom = await present(
      ctx,
      target('.mdc-data-table__row', { textIncludes: area, within: 'ha-config-entities' }),
      'Find its entities in the room',
      10_000,
    );
    await capture(ctx, 'Its entities');
    return { roomListsDevice, deviceShowsRoom, controlsInRoom };
  },

  // People and users: a household member who signs in without admin rights.

  async addPerson(ctx: VerbContext, body?: { name?: string; admin?: string }): Promise<{ added: boolean; username: string; name: string; admin: boolean }> {
    const name = unique(required(body?.name, 'person name'));
    const admin = body?.admin === 'administrator';
    const username = `${slugify(name).replace(/_/g, '')}`;
    // New per run, registered as a session secret before it is ever typed.
    const password = randomBytes(18).toString('base64url');
    ctx.exportPrivate('memberPassword', password);
    ctx.state.set('memberPassword', password);
    ctx.state.set('memberName', name);
    ctx.state.set('memberUsername', username);

    await goto(ctx, '/config/person', 'Open People');
    await press(ctx, target('ha-button', { text: 'Add person', within: 'ha-config-person' }), 'Press Add person');
    await waitFor(ctx, target(TEXT_INPUT, { within: 'dialog-person-detail' }), 'Wait for the person form');
    await type(ctx, target(TEXT_INPUT, { within: 'dialog-person-detail' }), name, 'Type their name');
    await press(ctx, target('ha-switch', { within: 'dialog-person-detail' }), 'Turn on Allow login');
    // With unlinked user accounts around, HA first asks whether to reuse one.
    const choose = target('ha-list-item-button', { textIncludes: 'Create a new username' });
    if (await present(ctx, choose, 'Check whether HA offers existing accounts', 2_000)) {
      await press(ctx, choose, 'Create a new username');
    }
    const form = { within: 'dialog-add-user' };
    await waitFor(ctx, target('input[name="username"]', form), 'Wait for the account form');
    await type(ctx, target('input[name="username"]', form), username, 'Type a username');
    await type(ctx, target('input[name="password"]', form), password, 'Type a password');
    await type(ctx, target('input[name="passwordConfirm"]', form), password, 'Confirm the password');
    if (admin) {
      await pressFound(
        ctx,
        `(ha) => {
          const row = ha.deepAll('ha-row-item', ha.deepAll('dialog-add-user')[0] ?? document).find((r) => ha.text(r).startsWith('Administrator'));
          return row ? row.querySelector('ha-switch') : null;
        }`,
        'Make them an administrator',
      );
    }
    await press(ctx, target('ha-button', { text: 'Create', ...form }), 'Press Create');
    await waitFor(ctx, target('*', { text: username, within: 'dialog-person-detail' }), 'Wait for the linked account');
    await press(ctx, target('ha-button', { text: 'Add', within: 'dialog-person-detail' }), 'Press Add');
    const added = await present(ctx, target('ha-list-item', { text: name, within: 'ha-config-person' }), 'Find them in People', 10_000);
    return { added, username, name, admin };
  },

  async signOut(ctx: VerbContext): Promise<{ signedOut: boolean }> {
    await goto(ctx, '/profile/dashboard', 'Open the profile');
    await press(ctx, target('ha-button', { text: 'Log out', within: 'ha-profile-dashboard' }), 'Press Log out');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Log out', within: 'dialog-box' }), 'Confirm Log out');
    const signedOut = await present(ctx, target('input[name="username"]'), 'Wait for the sign-in form', 15_000);
    return { signedOut };
  },

  async memberSignsIn(ctx: VerbContext): Promise<{ signedIn: boolean }> {
    const username = remembered(ctx, 'memberUsername', 'member username');
    const password = remembered(ctx, 'memberPassword', 'member password');
    await waitFor(ctx, target('input[name="username"]'), 'Wait for the sign-in form');
    await type(ctx, target('input[name="username"]'), username, 'Type their username');
    await type(ctx, target('input[name="password"]'), password, 'Type their password');
    await press(ctx, target('ha-button', { text: 'Log in' }), 'Press Log in');
    const signedIn = await waitForPath(ctx, DASHBOARD_PATH, 'Wait for their dashboard', 20_000);
    return { signedIn };
  },

  async memberView(ctx: VerbContext): Promise<{ greetedByName: boolean; settingsInSidebar: boolean; settingsRefused: boolean; landedOn: string }> {
    const name = remembered(ctx, 'memberName', 'member name');
    const greetedByName = await present(ctx, target('h1, h2', { textIncludes: name }), 'Wait for the greeting', 20_000);
    const { settingsInSidebar } = await read<{ settingsInSidebar: boolean }>(
      ctx,
      `(ha) => ({ settingsInSidebar: ha.deepAll('#sidebar-config, a[href="/config"]').some(ha.visible) })`,
      'Look for Settings in the sidebar',
    );
    await capture(ctx, 'Their home');
    // A bookmarked or shared Settings link must not open for them.
    await goto(ctx, '/config/integrations/dashboard', 'Follow a link to Settings');
    const settingsRefused = await waitForPath(ctx, DASHBOARD_PATH, 'Wait to be sent back home', 10_000);
    const { landedOn } = await read<{ landedOn: string }>(ctx, `() => ({ landedOn: location.pathname })`, 'Read where they landed');
    await capture(ctx, 'Where the Settings link led');
    return { greetedByName, settingsInSidebar, settingsRefused, landedOn };
  },

  async renameOwnProfile(ctx: VerbContext, body?: { name?: string }): Promise<{ saved: boolean; name: string }> {
    const name = unique(required(body?.name, 'new name'));
    ctx.state.set('memberName', name);
    await goto(ctx, '/profile/dashboard', 'Open their profile');
    await press(ctx, target('ha-button', { text: 'Edit profile', within: 'ha-profile-dashboard' }), 'Press Edit profile');
    const field = target(TEXT_INPUT, { within: 'dialog-edit-profile' });
    await waitFor(ctx, field, 'Wait for the profile form');
    await type(ctx, field, name, 'Type the new name');
    await press(ctx, target('ha-button', { text: 'Save', within: 'dialog-edit-profile' }), 'Press Save');
    const saved = await present(ctx, target('*', { text: name, within: 'ha-profile-dashboard' }), 'Wait for the new name on the profile', 10_000);
    return { saved, name };
  },

  async ownNameShown(ctx: VerbContext): Promise<{ onProfile: boolean; inSidebar: boolean }> {
    const name = remembered(ctx, 'memberName', 'member name');
    // Reload: the name must come back from Home Assistant, not the dialog.
    await goto(ctx, '/profile/dashboard', 'Reopen their profile');
    const onProfile = await present(ctx, target('*', { text: name, within: 'ha-profile-dashboard' }), 'Find the name on the profile', 15_000);
    const inSidebar = await present(ctx, target('#sidebar-profile', { textIncludes: name }), 'Find the name in the sidebar', 5_000);
    await capture(ctx, 'Their profile');
    return { onProfile, inSidebar };
  },

  // Backups: take one before a risky change, and be able to take it away.

  async backUpNow(ctx: VerbContext, body?: { name?: string }): Promise<{ setUpFirst: boolean; scheduleShown: boolean | null; created: boolean; name: string }> {
    const name = unique(required(body?.name, 'backup name'));
    ctx.state.set('backupName', name);
    await goto(ctx, '/config/backup/overview', 'Open Backups');
    await waitFor(ctx, target('ha-button', { text: 'Backup now', within: 'ha-config-backup-overview' }), 'Wait for the backup overview');
    // A home that never set up backups is walked through it first; the
    // recommended choice is what most owners pick.
    const setUpFirst = await present(ctx, target('ha-button', { text: 'Set up backups', within: 'ha-config-backup-overview' }), 'Check whether backups are set up', 2_000);
    let scheduleShown: boolean | null = null;
    if (setUpFirst) {
      await press(ctx, target('ha-button', { text: 'Set up backups', within: 'ha-config-backup-overview' }), 'Press Set up backups');
      // The wizard opens on a different step depending on where it was
      // started (intro, encryption key, or straight to the choice), so step
      // through with Next until the settings choice is on screen.
      const recommended = target('ha-list-item-button', { textIncludes: 'Recommended', within: 'ha-dialog-backup-onboarding' });
      for (let step = 0; step < 4 && !(await present(ctx, recommended, 'Look for the settings choice', 2_000)); step += 1) {
        await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'ha-dialog-backup-onboarding' }), 'Press Next');
      }
      await press(ctx, recommended, 'Choose the recommended settings');
      // Recorded, not required: this scenario is about the manual backup.
      scheduleShown = await present(ctx, target('*', { textIncludes: 'Daily and keep', within: 'ha-config-backup-overview' }), 'Wait for the schedule to show', 15_000);
      await capture(ctx, 'Backups after setup');
    }
    await goto(ctx, '/config/backup/backups', 'Open My backups');
    await press(ctx, target('ha-button', { text: 'Backup now', within: 'ha-config-backup-backups' }), 'Press Backup now');
    await press(ctx, target('ha-list-item-button', { textIncludes: 'Manual backup', within: 'ha-dialog-new-backup' }), 'Choose a manual backup');
    await press(ctx, target('ha-button', { text: 'Next', within: 'ha-dialog-generate-backup' }), 'Keep the default contents');
    const field = target(TEXT_INPUT, { within: 'ha-dialog-generate-backup' });
    await waitFor(ctx, field, 'Wait for the backup name');
    await type(ctx, field, name, 'Name the backup');
    await press(ctx, target('ha-button', { text: 'Create backup', within: 'ha-dialog-generate-backup' }), 'Press Create backup');
    // A small demo home backs up in seconds; a minute leaves room for a busy laptop.
    const created = await present(ctx, target('.mdc-data-table__row', { textIncludes: name, within: 'ha-config-backup-backups' }), 'Wait for the backup to finish', 60_000);
    await capture(ctx, 'The finished backup');
    return { setUpFirst, scheduleShown, created, name };
  },

  async backupListed(ctx: VerbContext): Promise<{ listedAfterReload: boolean; type: string; size: string; sizeShown: boolean; contents: string; hasSettingsAndHistory: boolean }> {
    const name = remembered(ctx, 'backupName', 'backup name');
    await openBackup(ctx, name);
    const details = await read<{ type: string; size: string; contents: string }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-config-backup-details')[0];
        const text = page ? (${TEXT})(page) : '';
        const type = /\\bType (\\S+)/.exec(text);
        const size = /\\bSize ([0-9.,]+ ?(?:bytes|B|KB|MB|GB))/i.exec(text);
        const restore = text.indexOf('Select what to restore');
        return { type: type ? type[1] : '', size: size ? size[1] : '', contents: restore >= 0 ? text.slice(restore, restore + 160) : '' };
      }`,
      'Read the backup details',
    );
    await capture(ctx, 'The backup details');
    return {
      listedAfterReload: true,
      ...details,
      sizeShown: /^[0-9.,]+\s*(bytes|B|KB|MB|GB)$/i.test(details.size),
      hasSettingsAndHistory: details.contents.includes('Settings and history'),
    };
  },

  async backupDownloads(ctx: VerbContext): Promise<{ status: number; bytes: number; archive: boolean }> {
    const name = remembered(ctx, 'backupName', 'backup name');
    await openBackup(ctx, name);
    // Downloading hands the browser a signed link and lets it save the file,
    // so nothing on screen can be read back. Watch for the link the page hands
    // the browser and fetch it once, the same way, to prove what a person
    // would get is a real backup archive. This only observes; it never clicks.
    await read(
      ctx,
      `() => {
        if (window.__attestDownloadWatch) return {};
        window.__attestDownloadWatch = new MutationObserver((records) => {
          for (const record of records) for (const node of record.addedNodes) {
            if (!(node instanceof HTMLAnchorElement) || !node.href.includes('/api/backup/download/')) continue;
            const xhr = new XMLHttpRequest();
            xhr.open('GET', node.href, false);
            xhr.overrideMimeType('text/plain; charset=x-user-defined');
            xhr.send();
            const body = xhr.responseText || '';
            // A tar archive names its format at byte 257.
            const archive = body.length > 262 && body.slice(257, 262) === 'ustar';
            document.body.dataset.attestDownload = JSON.stringify({ status: xhr.status, bytes: body.length, archive });
          }
        });
        window.__attestDownloadWatch.observe(document.body, { childList: true });
        return {};
      }`,
      'Watch for the download link',
    );
    await press(ctx, target('ha-dropdown[slot="toolbar-icon"] > ha-icon-button', { within: 'ha-config-backup-details' }), 'Open the backup menu');
    await press(ctx, target('ha-dropdown-item[value="download"]', { text: 'Download' }), 'Choose Download');
    await waitFor(ctx, target('body[data-attest-download]'), 'Wait for the download', 30_000);
    return read<{ status: number; bytes: number; archive: boolean }>(
      ctx,
      `() => JSON.parse(document.body.dataset.attestDownload || '{"status":0,"bytes":0,"archive":false}')`,
      'Read what was downloaded',
    );
  },

  // Helpers: a building block with no device behind it, such as "guest mode".

  async createToggle(ctx: VerbContext, body?: { name?: string }): Promise<{ created: boolean; name: string; entityId: string }> {
    const name = unique(required(body?.name, 'toggle name'));
    const entityId = `input_boolean.${slugify(name)}`;
    ctx.state.set('toggleName', name);
    await goto(ctx, '/config/helpers', 'Open Helpers');
    await waitFor(ctx, target('ha-button', { text: 'Create helper', within: 'ha-config-helpers' }), 'Wait for Helpers', 20_000);
    await press(ctx, target('ha-button', { text: 'Create helper', within: 'ha-config-helpers' }), 'Press Create helper');
    await press(ctx, target('ha-list-item', { text: 'Toggle', within: 'dialog-helper-detail' }), 'Choose Toggle');
    const field = target(TEXT_INPUT, { within: 'ha-input_boolean-form' });
    await waitFor(ctx, field, 'Wait for the toggle form');
    await type(ctx, field, name, 'Name the toggle');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: 'dialog-helper-detail' }), 'Press Create');
    const created = await present(ctx, target('.mdc-data-table__row', { textIncludes: name, within: 'ha-config-helpers' }), 'Find the toggle in Helpers', 15_000);
    return { created, name, entityId };
  },

  async switchToggle(ctx: VerbContext, body?: { state?: string }): Promise<{ before: string; after: string; switched: boolean }> {
    const wanted = required(body?.state, 'on or off') === 'on' ? 'On' : 'Off';
    const name = remembered(ctx, 'toggleName', 'toggle helper');
    const before = await openHelper(ctx, name);
    if (before !== wanted) {
      await press(ctx, target('ha-control-switch', { within: 'ha-more-info-dialog' }), `Switch it ${wanted.toLowerCase()}`);
      await waitFor(ctx, target('p.state', { text: wanted, within: 'ha-more-info-state-header' }), `Wait for it to show ${wanted}`);
    }
    // Reopen from a fresh page: the state must come from Home Assistant.
    const after = await openHelper(ctx, name);
    return { before, after, switched: before !== wanted && after === wanted };
  },

  async toggleKept(ctx: VerbContext): Promise<{ stateAfterReload: string; stillOn: boolean }> {
    const name = remembered(ctx, 'toggleName', 'toggle helper');
    const stateAfterReload = await openHelper(ctx, name);
    return { stateAfterReload, stillOn: stateAfterReload === 'On' };
  },

  // Voice assistants: ask Assist in plain words.

  async askAssist(ctx: VerbContext, body?: { request?: string }): Promise<{ reply: string; answered: boolean }> {
    const request = required(body?.request, 'request');
    await goto(ctx, '/home/overview', 'Open the Overview');
    await waitFor(ctx, target('hui-root'), 'Wait for the Overview');
    await pressFound(ctx, iconButton('Assist', 'hui-root'), 'Open Assist');
    const field = target('input', { within: 'ha-input#message-input' });
    await waitFor(ctx, field, 'Wait for Assist');
    const { replies } = await read<{ replies: number }>(
      ctx,
      `(ha) => ({ replies: ha.deepAll('.message.hass', ha.deepAll('ha-assist-chat')[0] ?? document).length })`,
      'Count the replies so far',
    );
    await type(ctx, field, request, 'Type the request');
    await press(ctx, target('ha-icon-button', { within: 'ha-input#message-input' }), 'Send it');
    // The reply bubble appears as soon as the request is sent and is filled
    // in when Assist answers; wait for a new bubble with words in it.
    const reply = await until(
      ctx,
      `(ha) => {
        const chat = ha.deepAll('ha-assist-chat')[0];
        const bubbles = chat ? ha.deepAll('.message.hass', chat) : [];
        if (bubbles.length <= ${replies}) return null;
        const text = ha.deepAll('p', bubbles[bubbles.length - 1]).map((p) => p.textContent.trim()).join(' ').trim();
        return text && text !== '…' ? text : null;
      }`,
      'Wait for the answer',
      15_000,
    );
    await capture(ctx, 'The answer');
    ctx.state.set('assistReply', reply ?? '');
    return { reply: reply ?? '', answered: !!reply };
  },

  async assistAnswered(ctx: VerbContext, body?: { expected?: string }): Promise<{ reply: string; matches: boolean }> {
    const expected = required(body?.expected, 'expected answer');
    const reply = String(ctx.state.get('assistReply') ?? '');
    return { reply, matches: reply === expected };
  },

  async lightIs(ctx: VerbContext, body?: { name?: string; state?: string }): Promise<{ state: string; matches: boolean }> {
    const name = required(body?.name, 'light name');
    const wanted = required(body?.state, 'on or off');
    const state = await moreInfoState(ctx, await entityIdFor(ctx, name));
    return { state, matches: wanted === 'off' ? state === 'Off' : state !== 'Off' && state !== 'Unavailable' };
  },

  // Labs: try a preview feature and turn it off again, no restart.

  async setPreview(ctx: VerbContext, body?: { feature?: string; state?: string }): Promise<{ enabled: boolean; switched: boolean; askedToConfirm: boolean }> {
    const feature = required(body?.feature, 'preview feature');
    const turnOn = required(body?.state, 'on or off') === 'on';
    await goto(ctx, '/config/labs', 'Open Labs');
    await waitFor(ctx, target('h2', { text: feature, within: 'ha-config-labs' }), `Find ${feature}`);
    const { featureId } = await read<{ featureId: string | null }>(
      ctx,
      `(ha) => {
        const card = ha.deepAll('ha-card[data-feature-id]', ha.deepAll('ha-config-labs')[0] ?? document)
          .find((c) => ha.deepAll('h2', c).some((h) => ha.text(h) === ${JSON.stringify(feature)}));
        return { featureId: card ? card.getAttribute('data-feature-id') : null };
      }`,
      `Find the ${feature} card`,
    );
    if (!featureId) throw new Error(`Labs has no preview called "${feature}"`);
    const card = `ha-card[data-feature-id="${featureId}"]`;
    const flip = async (on: boolean): Promise<boolean> => {
      await press(ctx, target('ha-button', { text: on ? 'Enable' : 'Disable', within: card }), on ? `Enable ${feature}` : `Disable ${feature}`);
      // Turning on offers a backup first (left off: Backups has its own
      // scenario, and two backups cannot run at once); turning off asks to confirm.
      const dialog = on ? 'dialog-labs-preview-feature-enable' : 'dialog-box';
      const confirm = target('ha-button[slot="primaryAction"]', { within: dialog });
      const asked = await present(ctx, confirm, 'Wait for the confirmation', 5_000);
      if (asked) await press(ctx, confirm, on ? 'Confirm Enable' : 'Confirm Disable');
      await present(ctx, target('ha-button', { text: on ? 'Disable' : 'Enable', within: card }), 'Wait for the preview to switch', 10_000);
      return asked;
    };
    // A run interrupted between "on" and "off" leaves the preview on; switch
    // it off first so this run's "on" is a real change.
    const alreadyOn = await present(ctx, target('ha-button', { text: 'Disable', within: card }), 'Check whether it is on already', 1_000);
    if (turnOn && alreadyOn) await flip(false);
    const askedToConfirm = turnOn || alreadyOn ? await flip(turnOn) : false;
    const enabled = await present(ctx, target('ha-button', { text: 'Disable', within: card }), 'Read the preview state', 2_000);
    await capture(ctx, `${feature} ${enabled ? 'on' : 'off'}`);
    return { enabled, switched: enabled === turnOn, askedToConfirm };
  },

  async snowOnScreen(ctx: VerbContext, body?: { expect?: string }): Promise<{ snowflakes: number; snowing: boolean }> {
    // Any page will do: winter mode draws over the whole app. Stay on the
    // Labs page, so nothing reloads and no restart can sneak in.
    const flakes = `(ha) => ha.deepAll('svg.snowflake', ha.deepAll('ha-snowflakes')[0] ?? document.createElement('div')).filter(ha.visible).length`;
    if (body?.expect === 'falling') {
      await present(ctx, target('svg.snowflake', { within: 'ha-snowflakes' }), 'Wait for snow', 10_000);
    } else {
      await until(ctx, `(ha) => ((${flakes})(ha) === 0 ? 'clear' : null)`, 'Wait for the snow to stop', 10_000);
    }
    await capture(ctx, 'The screen');
    const { snowflakes } = await read<{ snowflakes: number }>(ctx, `(ha) => ({ snowflakes: (${flakes})(ha) })`, 'Count snowflakes on screen');
    return { snowflakes, snowing: snowflakes > 0 };
  },

  // Marketplace: community projects, behind an informed agreement.

  async openMarketplace(ctx: VerbContext): Promise<{ opened: boolean }> {
    await goto(ctx, '/config/dashboard', 'Open Settings');
    await press(ctx, target('a[href="/marketplace"]', { within: 'ha-config-dashboard' }), 'Choose Marketplace');
    // The catalog comes from GitHub on first open; give it time.
    const opened = await present(ctx, target('ha-marketplace-router, ha-marketplace-warning', { within: 'ha-panel-marketplace' }), 'Wait for the Marketplace', 30_000);
    return { opened };
  },

  async marketplaceNotice(ctx: VerbContext): Promise<{ noticeShown: boolean; noticeText: string; saysNotReviewed: boolean; continueBlocked: boolean; marketplaceUsable: boolean }> {
    const noticeShown = await present(ctx, target('ha-checkbox', { within: 'ha-marketplace-warning' }), 'Wait for the community notice', 30_000);
    const notice = await read<{ noticeText: string; saysNotReviewed: boolean; continueBlocked: boolean; marketplaceUsable: boolean }>(
      ctx,
      `(ha) => {
        const warning = ha.deepAll('ha-marketplace-warning')[0];
        const proceed = warning ? ha.deepAll('ha-button[slot="primaryAction"]', warning).find(ha.visible) : undefined;
        const router = ha.deepAll('ha-marketplace-router')[0];
        const text = warning ? (${TEXT})(warning) : '';
        return {
          noticeText: text.slice(0, 160),
          saysNotReviewed: /not\\s+reviewed by the Home Assistant/i.test(text),
          continueBlocked: !!proceed && ha.disabled(proceed),
          marketplaceUsable: !!router && !router.inert,
        };
      }`,
      'Read the notice',
    );
    await capture(ctx, 'The community notice');
    return { noticeShown, ...notice };
  },

  async agreeToMarketplaceRisks(ctx: VerbContext): Promise<{ agreed: boolean }> {
    await press(ctx, target('ha-checkbox', { within: 'ha-marketplace-warning' }), 'Tick I understand the risks and agree');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Continue', within: 'ha-marketplace-warning' }), 'Press Continue');
    const agreed = await waitForPath(ctx, '/marketplace/browse', 'Wait for the catalog', 15_000);
    return { agreed };
  },

  async openMarketplaceProject(ctx: VerbContext, body?: { name?: string }): Promise<{
    opened: boolean;
    madeByCommunity: boolean;
    requiresVersion: string;
    versionShown: boolean;
    downloadsShown: boolean;
    starsShown: boolean;
    installAvailable: boolean;
  }> {
    const name = required(body?.name, 'project name');
    const search = target(TEXT_INPUT, { within: 'ha-marketplace-dashboard' });
    await waitFor(ctx, search, 'Wait for the catalog search');
    await type(ctx, search, name, `Search for ${name}`);
    const row = target('.mdc-data-table__row', { text: name, within: 'ha-marketplace-dashboard' });
    await waitFor(ctx, row, `Find ${name}`, 15_000);
    await press(ctx, row, `Open ${name}`);
    const opened = await waitForPath(ctx, '/marketplace/repository/', 'Wait for the project page', 15_000);
    await waitFor(ctx, target('ha-button', { text: 'Install', within: 'ha-marketplace-repository-dashboard' }), 'Wait for the project details', 30_000);
    const page = await read<{ text: string; installEnabled: boolean }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-marketplace-repository-dashboard')[0];
        const text = page ? (${TEXT})(page).slice(0, 4000) : '';
        const install = page ? ha.deepAll('ha-button', page).filter(ha.visible).find((b) => ha.text(b) === 'Install') : undefined;
        return { text, installEnabled: !!install && !ha.disabled(install) };
      }`,
      'Read the project page',
    );
    const text = page.text;
    await capture(ctx, `The ${name} project`);
    return {
      opened,
      madeByCommunity: /not tested or reviewed by the Home Assistant project/.test(text),
      requiresVersion: /Requires Home Assistant ([0-9.]+) or newer/.exec(text)?.[1] ?? '',
      versionShown: /Requires Home Assistant [0-9]+\.[0-9]+(\.[0-9]+)? or newer/.test(text),
      downloadsShown: /Downloaded [0-9][0-9,.]* times/.test(text),
      starsShown: /[0-9][0-9,.]* stars on GitHub/.test(text),
      installAvailable: page.installEnabled,
    };
  },
};

export const verbsMeta = {
  addLocalTodoList: { title: 'Add the Local to-do integration' },
  todoListAvailable: { title: 'Find the new list' },
  findAirSensor: { title: 'Find the air sensor' },
  nameEntity: { title: 'Name the battery reading' },
  renameDevice: { title: 'Rename the device' },
  readingShownWithContext: { title: 'Check how the reading is named' },
  readingEntityId: { title: "Check the reading's entity ID" },
  createArea: { title: 'Create a room' },
  moveDeviceToArea: { title: 'Move a device into the room' },
  deviceInArea: { title: 'Check the room and the device' },
  addPerson: { title: 'Add a person who can sign in' },
  signOut: { title: 'Sign out' },
  memberSignsIn: { title: 'Sign in as the new person' },
  memberView: { title: 'Check what they can reach' },
  renameOwnProfile: { title: 'Change their own name' },
  ownNameShown: { title: 'Check their name' },
  backUpNow: { title: 'Back up now' },
  backupListed: { title: 'Check the backup' },
  backupDownloads: { title: 'Download the backup' },
  createToggle: { title: 'Create a toggle helper' },
  switchToggle: { title: 'Switch the toggle' },
  toggleKept: { title: 'Check the toggle' },
  askAssist: { title: 'Ask Assist' },
  assistAnswered: { title: "Check Assist's answer" },
  lightIs: { title: 'Check the light' },
  setPreview: { title: 'Switch a Labs preview' },
  snowOnScreen: { title: 'Look for snow' },
  openMarketplace: { title: 'Open the Marketplace' },
  marketplaceNotice: { title: 'Read the community notice' },
  agreeToMarketplaceRisks: { title: 'Agree to the community notice' },
  openMarketplaceProject: { title: 'Open a Marketplace project' },
};
