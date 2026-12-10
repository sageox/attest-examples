import { randomBytes } from 'node:crypto';

import type { VerbContext } from '@sageox/attest';

import type { HaTarget, HaUiAction } from '../../../executors/ha-ui.js';
import { verbs as areaVerbs } from './areas.js';
import { attemptToOpen, goto, observe, paste, press, read, target, type, until, waitFor, waitForPath } from './home.js';

// Settings > Automations & scenes: the automation, script and scene editors
// and blueprints, plus the few entity controls (a light, a switch, a button, a
// text display) a scenario needs to make something run or to see what it did.

const SAVED_PATH = '/config/automation/edit/\\d+$';

// The dialog HA shows on save when it wants a name confirmed. Its primary
// action ("Rename") is the button issue home-assistant/frontend#52987 left
// disabled for pasted YAML that already carried an alias.
const SAVE_DIALOG = 'ha-dialog-automation-save';

const AUTOMATION_EDITOR = 'ha-automation-editor';
const SCRIPT_EDITOR = 'ha-script-editor';
const SCENE_EDITOR = 'ha-scene-editor';
const BLUEPRINT_FORM = 'blueprint-automation-editor';
// Where "Add trigger/condition/action" lands: one searchable list of choices.
const ADD_DIALOG = 'add-automation-element-dialog';
// The panel beside the editor that edits whichever step is selected.
const SIDEBAR = 'ha-automation-sidebar';
// HA's own small prompt and confirmation dialogs (add note, confirm delete).
const PROMPT = 'dialog-box';
const MORE_INFO = 'ha-more-info-dialog';
// The big state line at the top of an entity's dialog: "Off", "On", "71%".
const STATE_LINE = (text: string | null = null) => target('p.state', { text: text ?? undefined, within: 'ha-more-info-state-header' });
// The editor's own menu (top right). Each step row has a menu of its own, so
// the toolbar's is the one slotted into the page toolbar.
const EDITOR_MENU = 'ha-dropdown[slot="toolbar-icon"] > ha-icon-button[aria-haspopup="menu"]';
// The Save button floats over every editor; it carries the "dirty" class
// while there are unsaved changes.
const SAVE_BUTTON = 'ha-button[slot="fab"]';

// A short random tag keeps names unique per run: the "ready" instance outlives
// one scenario, and a leftover with the same name would let a list check pass
// without this run having saved anything.
function unique(name: string): string {
  return `${name} ${randomBytes(2).toString('hex')}`;
}

function recorded(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`No ${what} recorded yet: an earlier step must create it`);
  return value;
}

function need<T extends Record<string, unknown>>(verb: string, body: T | undefined, ...keys: (keyof T & string)[]): T {
  for (const key of keys) {
    if (body?.[key] === undefined || body[key] === '') throw new Error(`${verb} needs ${keys.join(', ')}`);
  }
  return body as T;
}

/**
 * Page-side source of `pathOf(el)`: a CSS path from the element up through
 * its ancestors in the same shadow root, each step pinned by its position
 * among same-tag siblings, counted from both ends. HA wraps many controls
 * one per parent (preset buttons, list options) and nests step lists inside
 * steps, so a single position matches several elements; the path does not.
 */
const PATH_OF = `(el) => {
  const parts = [];
  for (let cur = el, depth = 0; cur && cur.nodeType === 1 && depth < 6; cur = cur.parentElement, depth += 1) {
    const sibs = cur.parentNode ? [...cur.parentNode.children].filter((c) => c.tagName === cur.tagName) : [cur];
    parts.unshift(cur.tagName.toLowerCase() + ':nth-of-type(' + (sibs.indexOf(cur) + 1) + '):nth-last-of-type(' + (sibs.length - sibs.indexOf(cur)) + ')');
  }
  return parts.join(' > ');
}`;

/**
 * Wait for a target without failing the verb: returns whether it showed up,
 * so a verification can report what the screen showed instead of throwing.
 */
async function appears(ctx: VerbContext, control: HaTarget, label: string, timeoutMs: number): Promise<boolean> {
  const action: HaUiAction = { executor: 'ha-ui', kind: 'wait', payload: { target: control, timeoutMs, label } };
  const outcome = await ctx.dispatch(action);
  if (outcome.status === 'completed') return true;
  // Only "never showed up" is an answer; anything else (a crashed page, a
  // lost browser) must not pass for "not there".
  if (outcome.diagnostics?.some((diagnostic) => diagnostic.code === 'ha-ui.missing')) return false;
  throw new Error(`${label}: wait ${outcome.status} (${outcome.diagnostics?.[0]?.message ?? 'no detail'})`);
}

async function editorMenu(ctx: VerbContext, editor: string, item: string, label: string) {
  await press(ctx, target(EDITOR_MENU, { within: editor }), 'Open the editor menu');
  await press(ctx, target(`ha-dropdown-item[value="${item}"]`), label);
}

/**
 * The CSS for one row (a step, or a table row), picked by the name it shows.
 * Rows of one list are siblings, so their position is stable for the rest of
 * the step.
 */
async function rowFor(ctx: VerbContext, rowTag: string, header: string): Promise<string> {
  const { css, headers } = await read<{ css: string; headers: string[] }>(
    ctx,
    `(ha) => {
      const rows = ha.deepAll(${JSON.stringify(rowTag)}).filter(ha.visible);
      // A step row's name is its header; a plain table row's is its own text.
      const headerOf = (row) => { const h = ha.deepAll('h3[slot="header"], [slot="header"]', row)[0]; return h ? ha.text(h) : ha.text(row); };
      const row = rows.find((r) => headerOf(r).startsWith(${JSON.stringify(header)}));
      const pathOf = ${PATH_OF};
      return { css: row ? pathOf(row) : '', headers: rows.map(headerOf) };
    }`,
    `Find the "${header}" step`,
  );
  if (!css) throw new Error(`No "${header}" step; the editor shows: ${headers.join(' | ') || 'no steps'}`);
  return css;
}

async function rowMenu(ctx: VerbContext, row: string, item: string, label: string) {
  await press(ctx, target('ha-icon-button[slot="trigger"]', { within: row }), 'Open the step menu');
  await press(ctx, target(`ha-dropdown-item[value="${item}"]`), label);
}

/**
 * Add one trigger, condition or action the way the editor offers it: press
 * "Add …", search, pick the named choice, and wait for its settings to open
 * in the sidebar.
 */
async function addStep(ctx: VerbContext, editor: string, kind: 'trigger' | 'condition' | 'action', search: string, choice: string) {
  await press(ctx, target('ha-button', { text: `Add ${kind}`, within: editor }), `Press Add ${kind}`);
  const searchBox = target('input', { within: ADD_DIALOG });
  await waitFor(ctx, searchBox, `Wait for the list of ${kind}s`);
  await type(ctx, searchBox, search, `Search for "${search}"`);
  await press(ctx, target('ha-list-item-button', { text: choice, within: ADD_DIALOG }), `Choose "${choice}"`);
  await waitFor(ctx, target('span[slot="title"]', { text: choice, within: SIDEBAR }), `Wait for the "${choice}" settings`);
}

/**
 * Search a picker that is open and pick one entity. Pickers list an entity
 * and its device under the same name; the entity row's second line is its
 * kind ("Light", "Button"), the device row's is the integration.
 */
async function pickEntity(ctx: VerbContext, name: string, kind: string) {
  const searchBox = target('input', { within: 'ha-picker-combo-box' });
  await waitFor(ctx, searchBox, 'Wait for the picker search');
  await type(ctx, searchBox, name, `Search for "${name}"`);
  // Options read "<name>", then context lines (its room or floor, when it
  // has one), then "<kind>". A related entity ("Battery" over "Outside
  // Temperature" over "Sensor") contains both words too, so the name must be
  // the first line and the kind any later line.
  const option = await until<{ css: string }>(
    ctx,
    `(ha) => {
      const options = ha.deepAll('ha-list-item-option', ha.deepAll('ha-picker-combo-box')[0] ?? document).filter(ha.visible);
      const lines = (o) => ha.text(o).split('\\n').map((l) => l.trim()).filter(Boolean);
      const hit = options.find((o) => lines(o)[0] === ${JSON.stringify(name)} && lines(o).includes(${JSON.stringify(kind)}));
      const pathOf = ${PATH_OF};
      return { done: !!hit, css: hit ? pathOf(hit) : '' };
    }`,
    `Wait for the ${name} ${kind.toLowerCase()} in the list`,
    10_000,
  );
  if (!option.satisfied || !option.data) throw new Error(`The picker offers no ${kind.toLowerCase()} named "${name}"`);
  await press(ctx, target(option.data.css, { within: 'ha-picker-combo-box' }), `Pick the ${name} ${kind.toLowerCase()}`);
}

/** "Add target" in `scope` (the sidebar, or a blueprint's form), then one entity. */
async function chooseTarget(ctx: VerbContext, scope: string, name: string, kind: string) {
  await press(ctx, target('ha-button', { text: 'Add target', within: scope }), 'Press Add target');
  await pickEntity(ctx, name, kind);
  await waitFor(ctx, target('ha-list-item-button', { text: name, within: scope }), `Wait for ${name} to be the target`);
}

/**
 * The entity id behind a name the owner sees, for the entity's own dialog
 * link. Read from the frontend's state, never used as an assertion.
 */
async function entityIdFor(ctx: VerbContext, name: string, domain: string): Promise<string> {
  const { ids } = await read<{ ids: string[] }>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant')?.hass;
      const states = hass ? Object.values(hass.states) : [];
      return { ids: states
        .filter((s) => s.entity_id.startsWith(${JSON.stringify(`${domain}.`)}) && s.attributes.friendly_name === ${JSON.stringify(name)})
        .map((s) => s.entity_id) };
    }`,
    `Find the ${domain} named ${name}`,
  );
  if (ids.length !== 1) throw new Error(`Expected one ${domain} named "${name}", found ${ids.length}`);
  return ids[0];
}

/** Open an entity's dialog through its shareable link (?more-info-entity-id=). */
async function openEntity(ctx: VerbContext, entityId: string, ready: HaTarget, label: string) {
  await goto(ctx, `/home?more-info-entity-id=${encodeURIComponent(entityId)}`, label);
  await waitFor(ctx, ready, `${label}: wait for its controls`);
}

async function stateShown(ctx: VerbContext): Promise<string> {
  const { shown } = await read<{ shown: string }>(
    ctx,
    `(ha) => {
      const line = ha.deepAll('p.state', ha.deepAll('${MORE_INFO}')[0] ?? document).find(ha.visible);
      return { shown: line ? ha.text(line) : '' };
    }`,
    'Read the state shown',
  );
  return shown;
}

/**
 * A control whose accessible name lives on a native button inside its shadow
 * root, while its icon is slotted in from outside. A click lands on that icon,
 * so press the host: the one among its siblings whose inner button has `label`.
 */
async function pressLabeledHost(ctx: VerbContext, hostTag: string, label: string, scope: string, what: string, required = true): Promise<boolean> {
  const { css, owner } = await read<{ css: string; owner: string }>(
    ctx,
    `(ha) => {
      const host = ha.deepAll(${JSON.stringify(hostTag)}, ha.deepAll(${JSON.stringify(scope)})[0] ?? document)
        .filter(ha.visible)
        .find((h) => ha.deepAll(${JSON.stringify(`[aria-label="${label}"]`)}, h).some((e) => e !== h));
      const pathOf = ${PATH_OF};
      // The component that renders the control, which tells apart two
      // identical groups (a cover's position presets and its tilt presets).
      const owner = host ? host.getRootNode().host : null;
      return { css: host ? pathOf(host) : '', owner: owner ? owner.tagName.toLowerCase() : '' };
    }`,
    `Find "${label}"`,
  );
  if (!css) {
    if (required) throw new Error(`No "${label}" control in ${scope}`);
    return false;
  }
  await press(ctx, target(css, { within: owner || scope }), what);
  return true;
}

/**
 * With a switch's dialog open, put it in the wanted state. Most switches show
 * one big toggle; a switch that cannot report its state (an "assumed state"
 * switch) shows separate Turn on / Turn off buttons instead.
 */
async function setSwitchInDialog(ctx: VerbContext, name: string, on: boolean): Promise<boolean> {
  const wanted = on ? 'On' : 'Off';
  if ((await stateShown(ctx)) !== wanted) {
    const { toggle } = await read<{ toggle: boolean }>(
      ctx,
      `(ha) => ({ toggle: ha.deepAll('ha-control-switch', ha.deepAll('${MORE_INFO}')[0] ?? document).some(ha.visible) })`,
      'Read which switch control is shown',
    );
    if (toggle) await press(ctx, target('ha-control-switch', { within: MORE_INFO }), `Switch ${name} ${wanted.toLowerCase()}`);
    else await pressLabeledHost(ctx, 'ha-control-button', on ? 'Turn on' : 'Turn off', MORE_INFO, `Switch ${name} ${wanted.toLowerCase()}`);
    await waitFor(ctx, STATE_LINE(wanted), `Wait for ${name} to show ${wanted}`);
  }
  return (await stateShown(ctx)) === wanted;
}

/** Any entity by the name the owner sees: its id and its kind (domain). */
async function entityNamed(ctx: VerbContext, name: string): Promise<{ id: string; domain: string; state: string }> {
  const { found } = await read<{ found: { id: string; state: string }[] }>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant')?.hass;
      const states = hass ? Object.values(hass.states) : [];
      return { found: states.filter((s) => s.attributes.friendly_name === ${JSON.stringify(name)}).map((s) => ({ id: s.entity_id, state: s.state })) };
    }`,
    `Find the device named ${name}`,
  );
  if (found.length !== 1) throw new Error(`Expected one device named "${name}", found ${found.length}`);
  return { id: found[0].id, domain: found[0].id.split('.')[0], state: found[0].state };
}

/** Wait until Home Assistant itself reports the entity in `state` (REST, read-only). */
async function reported(ctx: VerbContext, entityId: string, state: string, timeoutMs: number): Promise<boolean> {
  const seen = await observe(
    ctx,
    '/api/states',
    `(states) => { const s = states.find((x) => x.entity_id === ${JSON.stringify(entityId)}); return { done: !!s && s.state === ${JSON.stringify(state)}, state: s ? s.state : null }; }`,
    `Wait for Home Assistant to report ${entityId} ${state}`,
    timeoutMs,
  );
  return seen.satisfied;
}

/**
 * Put a device in a state from its own dialog, the way an owner would: the
 * power button of a light, the big toggle of a switch, siren, lock, valve or
 * simple cover, or the Open/Close buttons of a cover that has a position.
 * Done once Home Assistant reports the new state (a moving cover takes a few
 * seconds to get there).
 */
async function setDevice(ctx: VerbContext, name: string, wanted: 'on' | 'off' | 'open' | 'closed' | 'docked'): Promise<boolean> {
  const { id, domain, state } = await entityNamed(ctx, name);
  if (state === wanted) return true;
  await openEntity(ctx, id, target('ha-more-info-state-header', { within: MORE_INFO }), `Open ${name}`);
  const { toggle } = await read<{ toggle: boolean }>(
    ctx,
    `(ha) => ({ toggle: ha.deepAll('ha-control-switch', ha.deepAll('${MORE_INFO}')[0] ?? document).some(ha.visible) })`,
    'Read which control the dialog shows',
  );
  const what = `${wanted === 'open' ? 'Open' : wanted === 'closed' ? 'Close' : wanted === 'docked' ? 'Send home' : `Turn ${wanted}`} ${name}`;
  if (domain === 'light') {
    // The light's power button, labeled "Toggle" (a color light also has a
    // "Set white" button beside it).
    await pressLabeledHost(ctx, 'ha-icon-button', 'Toggle', MORE_INFO, what);
  } else if (toggle) {
    await press(ctx, target('ha-control-switch', { within: MORE_INFO }), what);
  } else {
    // Separate buttons: Turn on / Turn off for a switch that cannot report
    // its state, Open / Close for a simple cover, and only position presets
    // for a cover or valve that has a position (0 % is closed).
    const labels = {
      on: ['Turn on'],
      off: ['Turn off'],
      open: [`Open ${domain}`, 'Set position to 100%'],
      closed: [`Close ${domain}`, 'Set position to 0%'],
      docked: ['Return home'],
    }[wanted];
    let pressed = false;
    for (const label of labels) {
      if (!pressed) pressed = await pressLabeledHost(ctx, 'ha-control-button', label, MORE_INFO, what, false);
    }
    if (!pressed) throw new Error(`${name}'s dialog has no control to make it ${wanted}`);
  }
  // 30 s: a demo cover with a position moves about 10 % a second. A demo
  // vacuum sent home reports "returning" for 30 s before "docked".
  return reported(ctx, id, wanted, wanted === 'docked' ? 45_000 : 30_000);
}

/**
 * The CSS for one step row, picked by its header (`header`, a prefix; '' for
 * any) and, optionally, by an entity it names (`naming`). Searches inside
 * `scope` when given. Rows of one list are siblings, so the position holds
 * for the rest of the step.
 */
async function rowWhere(ctx: VerbContext, rowTag: string, header: string, naming: string | null, scope: string | null): Promise<string> {
  const { css, rows } = await read<{ css: string; rows: string[] }>(
    ctx,
    `(ha) => {
      const scope = ${scope ? `ha.deepAll(${JSON.stringify(scope)})[0] ?? document` : 'document'};
      const rows = ha.deepAll(${JSON.stringify(rowTag)}, scope).filter(ha.visible);
      // A step row's name is its header; a plain row's (a table row, a
      // settings row) is its own text.
      const headerOf = (row) => { const h = ha.deepAll('h3[slot="header"], [slot="header"], span[slot="heading"]', row)[0]; return h ? ha.text(h) : ha.text(row); };
      const names = (row) => ha.deepAll('button.target, [slot="headline"]', row).map(ha.text).join(' | ') + ' | ' + ha.text(row);
      const row = rows.find((r) => headerOf(r).startsWith(${JSON.stringify(header)}) && (${JSON.stringify(naming)} === null || names(r).includes(${JSON.stringify(naming ?? '')})));
      const pathOf = ${PATH_OF};
      return { css: row ? pathOf(row) : '', rows: rows.map(headerOf) };
    }`,
    `Find the "${header || naming}" row`,
  );
  if (!css) throw new Error(`No "${header}${naming ? ` naming ${naming}` : ''}" row; showing: ${rows.join(' | ') || 'none'}`);
  return css;
}

/** Select a step row so its settings open in the sidebar: press its icon. */
async function openRow(ctx: VerbContext, row: string, label: string) {
  await press(ctx, target('[slot="leading-icon"]', { within: row }), label);
  await waitFor(ctx, target('span[slot="title"]', { within: SIDEBAR }), `${label}: wait for its settings`);
}

/**
 * The text input of one form field, picked by the field's label (a form
 * renders one `ha-selector` per field, as siblings).
 */
async function formFieldInput(ctx: VerbContext, scope: string, label: string): Promise<HaTarget> {
  const { css } = await read<{ css: string }>(
    ctx,
    `(ha) => {
      const field = ha.deepAll('ha-selector', ha.deepAll(${JSON.stringify(scope)})[0] ?? document).find((s) => s.label === ${JSON.stringify(label)} && ha.visible(s));
      const pathOf = ${PATH_OF};
      return { css: field ? pathOf(field) : '' };
    }`,
    `Find the "${label}" field`,
  );
  if (!css) throw new Error(`No "${label}" field in ${scope}`);
  return target('input', { within: css });
}

/** A plain labeled text field (ha-input / ha-textfield) inside `scope`. */
async function formFieldByLabel(ctx: VerbContext, scope: string, label: string): Promise<HaTarget> {
  const { css } = await read<{ css: string }>(
    ctx,
    `(ha) => {
      const field = ha.deepAll('ha-input, ha-input-search, ha-textfield, ha-textarea', ha.deepAll(${JSON.stringify(scope)})[0] ?? document).find((f) => f.label === ${JSON.stringify(label)} && ha.visible(f));
      const pathOf = ${PATH_OF};
      return { css: field ? pathOf(field) : '' };
    }`,
    `Find the "${label}" field`,
  );
  if (!css) throw new Error(`No "${label}" field in ${scope}`);
  return target('input, textarea', { within: css });
}

async function stepCount(ctx: VerbContext): Promise<number> {
  const { count } = await read<{ count: number }>(
    ctx,
    `(ha) => ({ count: ha.deepAll('ha-automation-action-row', ha.deepAll('ha-automation-action')[0] ?? document).filter(ha.visible).length })`,
    'Count the steps',
  );
  return count;
}

/** The YAML the editor shows, line by line. */
async function yamlShown(ctx: VerbContext): Promise<string> {
  const { yaml } = await read<{ yaml: string }>(
    ctx,
    `(ha) => ({ yaml: ha.deepAll('.cm-line', ha.deepAll('ha-code-editor')[0] ?? document).map((l) => l.textContent).join('\\n') })`,
    'Read the YAML',
  );
  return yaml;
}

/** The CSS of the automation list row showing exactly `name`. */
async function listRowCss(ctx: VerbContext, name: string): Promise<string> {
  const { css } = await read<{ css: string }>(
    ctx,
    `(ha) => {
      const row = ha.deepAll('div.mdc-data-table__row.clickable', ha.deepAll('ha-automation-picker')[0] ?? document)
        .filter(ha.visible).find((r) => ha.text(r).split('\\n').map((l) => l.trim()).includes(${JSON.stringify(name)}));
      const pathOf = ${PATH_OF};
      return { css: row ? pathOf(row) : '' };
    }`,
    `Find ${name} in the list`,
  );
  if (!css) throw new Error(`${name} is not in the list`);
  return css;
}

/** Whether the on/off switch on a list row is on. */
async function rowSwitchOn(ctx: VerbContext, row: string): Promise<boolean> {
  const { on } = await read<{ on: boolean }>(
    ctx,
    `(ha) => { const sw = ha.deepAll('ha-switch', ha.deepAll(${JSON.stringify(row)}, ha.deepAll('ha-automation-picker')[0] ?? document)[0] ?? document)[0]; return { on: !!sw && sw.checked === true }; }`,
    'Read the on/off switch',
  );
  return on;
}

/** Whether the row showing `name` sits under the heading `heading`. */
async function rowUnderHeading(ctx: VerbContext, name: string, heading: string): Promise<boolean> {
  const { under } = await read<{ under: boolean }>(
    ctx,
    `(ha) => {
      const picker = ha.deepAll('ha-automation-picker')[0] ?? document;
      const top = (el) => el.getBoundingClientRect().top;
      const headings = ha.deepAll('div.mdc-data-table__row.group-header-row', picker).filter(ha.visible);
      const head = headings.find((h) => ha.text(h) === ${JSON.stringify(heading)});
      const row = ha.deepAll('div.mdc-data-table__row.clickable', picker).filter(ha.visible)
        .find((r) => ha.text(r).split('\\n').map((l) => l.trim()).includes(${JSON.stringify(name)}));
      if (!head || !row) return { under: false };
      return { under: top(row) > top(head) && !headings.some((h) => h !== head && top(h) > top(head) && top(h) < top(row)) };
    }`,
    `Check ${name} is under ${heading}`,
  );
  return under;
}

/** Open one of the automations "has automations named ..." created. */
async function openOneOf(ctx: VerbContext, base: string) {
  const ids = JSON.parse(recorded(ctx, 'automationIds', 'automations')) as Record<string, string>;
  const id = ids[base];
  if (!id) throw new Error(`No automation "${base}" was created in this scenario`);
  ctx.state.set('automationId', id);
  ctx.state.set('automationName', `${base} ${recorded(ctx, 'runTag', 'run tag')}`);
  await reopenAutomation(ctx);
}

/**
 * In an open picker, choose `name`, or create it ("Add new ...") and confirm
 * the dialog that asks for its details.
 */
async function pickOrCreate(ctx: VerbContext, name: string, create: boolean, detailDialog: string) {
  const searchBox = target('input', { within: 'ha-picker-combo-box' });
  await waitFor(ctx, searchBox, 'Wait for the picker search');
  await type(ctx, searchBox, name, `Search for "${name}"`);
  if (!create) {
    await press(ctx, target('ha-list-item-option', { textIncludes: name }), `Choose ${name}`);
    return;
  }
  await press(ctx, target('ha-list-item-option', { textIncludes: 'Add new' }), `Create "${name}"`);
  const confirm = target('ha-button[slot="primaryAction"]', { within: detailDialog });
  await waitFor(ctx, confirm, 'Wait for the details dialog');
  await press(ctx, confirm, `Confirm "${name}"`);
}

/** What "has an automation named ..." asks for, as the step file passes it. */
interface AutomationSpec extends Record<string, unknown> {
  name?: string;
  /** 'button', 'sunset', 'button-or-sunset' or 'none'. */
  start?: string;
  button?: string;
  /** 'open' or 'turn on'. */
  does?: string;
  device?: string;
  onlyWhileOn?: string;
  onlyIfLocked?: string;
  buttonId?: string;
  sunsetId?: string;
  onlyWhenStartedBy?: string;
  failFirst?: string;
  withVariable?: string;
}

async function automationYaml(ctx: VerbContext, spec: AutomationSpec): Promise<string[]> {
  const lines = [`alias: "${spec.name as string}"`, 'description: ""'];
  if (spec.withVariable === 'yes') lines.push('variables:', '  porch_brightness: 40');
  lines.push('triggers:');
  if (spec.start === 'button' || spec.start === 'button-or-sunset') {
    const { id } = await entityNamed(ctx, spec.button as string);
    lines.push('  - trigger: button.pressed', '    target:', `      entity_id: ${id}`, '    options: {}');
    if (spec.buttonId) lines.push(`    id: "${spec.buttonId}"`);
  }
  if (spec.start === 'sunset' || spec.start === 'button-or-sunset') {
    lines.push('  - trigger: sun', '    event: sunset');
    if (spec.sunsetId) lines.push(`    id: "${spec.sunsetId}"`);
  }
  if (spec.start === 'none') lines[lines.length - 1] = 'triggers: []';
  const conditions: string[] = [];
  if (spec.onlyWhileOn) {
    const { id } = await entityNamed(ctx, spec.onlyWhileOn);
    conditions.push('  - condition: state', `    entity_id: ${id}`, '    state: "on"');
  }
  if (spec.onlyIfLocked) {
    // The template shorthand: a bare template string as the whole condition
    // (frontend#54795 broke the trace graph for exactly this form).
    const { id } = await entityNamed(ctx, spec.onlyIfLocked);
    conditions.push(`  - "{{ is_state('${id}', 'locked') }}"`);
  }
  lines.push(...(conditions.length ? ['conditions:', ...conditions] : ['conditions: []']));
  lines.push('actions:');
  if (spec.failFirst === 'yes') {
    // No thermostat accepts 1000 °C: HA rejects the call when the step runs.
    lines.push('  - action: climate.set_temperature', '    target:', '      entity_id: climate.hvac', '    data:', '      temperature: 1000');
  }
  const { id, domain } = await entityNamed(ctx, spec.device as string);
  const service = spec.does === 'open' ? `${domain}.open_${domain}` : `${domain}.turn_on`;
  const step = [`- action: ${service}`, '  target:', `    entity_id: ${id}`];
  if (spec.withVariable === 'yes') step.push('  data:', '    brightness_pct: "{{ porch_brightness }}"');
  if (spec.onlyWhenStartedBy) {
    lines.push('  - if:', '      - condition: trigger', '        id:', `          - "${spec.onlyWhenStartedBy}"`, '    then:', ...step.map((l) => `      ${l}`));
  } else {
    lines.push(...step.map((l) => `  ${l}`));
  }
  if (spec.withVariable === 'yes') lines.push('  - delay: "00:00:01"');
  lines.push('mode: single');
  return lines;
}

/** Settings > Tools > States: choose the entity, type its new state, Set state. */
async function setStateInTools(ctx: VerbContext, name: string, entityId: string, value: string) {
  await goto(ctx, '/config/tools/state', 'Open Settings > Tools > States');
  await waitFor(ctx, target('ha-input-search', { within: 'tools-state' }), 'Wait for the entity states');
  const filter = await formFieldByLabel(ctx, 'tools-state', 'Filter entities');
  await type(ctx, filter, entityId, `Find ${name}`);
  await press(ctx, target('a', { text: entityId, within: 'tools-state' }), `Choose ${name}`);
  // Choosing an entity fills the "Set state" form (keeping its attributes);
  // open the form if it is collapsed.
  if (!(await appears(ctx, target('ha-input', { within: 'ha-expansion-panel' }), 'Look for the Set state form', 2_000))) {
    await press(ctx, target('div[slot="header"], .summary, #summary', { within: 'ha-expansion-panel' }), 'Open Set state');
  }
  const stateField = await formFieldByLabel(ctx, 'tools-state', 'State');
  await type(ctx, stateField, value, `Type ${value} as the state`);
  await press(ctx, target('ha-button', { text: 'Set state', within: 'tools-state' }), 'Press Set state');
}

/**
 * Blueprint fixtures by the name they give themselves, served by
 * ha/blueprint-server.py from tests/bdd/acceptance/fixtures/blueprints/.
 */
const BLUEPRINT_FILES: Record<string, string> = {
  'Garage door reminder': 'garage-reminder',
  'Dishwasher done notification': 'dishwasher-done',
};

/**
 * This run's link to a blueprint fixture. Home Assistant files an import
 * under the link's last segment, so the per-run tag in it keeps runs on the
 * shared instance apart; the same link later serves the author's update.
 */
function blueprintLink(ctx: VerbContext, name: string): string {
  const file = BLUEPRINT_FILES[name];
  if (!file) throw new Error(`No blueprint fixture is named "${name}"`);
  const tagged = `${file}.${randomBytes(3).toString('hex')}`;
  const link = `http://blueprints:8080/${tagged}.yaml`;
  ctx.state.set('blueprintName', name);
  ctx.state.set('blueprintFile', tagged);
  ctx.state.set('blueprintLink', link);
  return link;
}

/** The imported file as the blueprint list shows it. */
function blueprintFile(ctx: VerbContext): string {
  return recorded(ctx, 'blueprintFile', 'blueprint link');
}

function blueprintRow(ctx: VerbContext): HaTarget {
  return target('div.mdc-data-table__row', { textIncludes: blueprintFile(ctx), within: 'ha-blueprint-overview' });
}

/** One item of this run's blueprint's row menu in Blueprints. */
async function blueprintMenu(ctx: VerbContext, item: string) {
  await goto(ctx, '/config/blueprint/dashboard', 'Open Blueprints');
  await waitFor(ctx, blueprintRow(ctx), 'Wait for the blueprint');
  const row = await rowWhere(ctx, 'div.mdc-data-table__row', '', blueprintFile(ctx), 'ha-blueprint-overview');
  await press(ctx, target('ha-icon-button', { within: row }), "Open the blueprint's menu");
  await press(ctx, target('ha-dropdown-item', { text: item }), `Choose ${item}`);
}

/**
 * Wait for the blueprint form to show its questions. Saving reloads the form
 * (a spinner over "This blueprint doesn't have any inputs"), and an answer
 * given meanwhile is replaced by the saved one when it finishes.
 */
async function blueprintFormSettled(ctx: VerbContext) {
  const settled = await until<{ rows: number }>(
    ctx,
    `(ha) => {
      const form = ha.deepAll('${BLUEPRINT_FORM}')[0];
      if (!form) return { done: false, rows: 0 };
      const loading = ha.deepAll('ha-spinner, ha-circular-progress', form).some(ha.visible);
      const rows = ha.deepAll('ha-settings-row', form).filter(ha.visible).length;
      return { done: !loading && rows > 0, rows };
    }`,
    'Wait for the blueprint form to finish loading',
    15_000,
  );
  if (!settled.satisfied) throw new Error('The blueprint form never finished loading its questions');
}

/** The questions (input headings) the blueprint form shows right now. */
async function blueprintQuestions(ctx: VerbContext): Promise<string[]> {
  await blueprintFormSettled(ctx);
  const { questions } = await read<{ questions: string[] }>(
    ctx,
    `(ha) => ({ questions: ha.deepAll('span[slot="heading"]', ha.deepAll('${BLUEPRINT_FORM}')[0] ?? document).filter(ha.visible).map(ha.text) })`,
    'Read the questions the blueprint asks',
  );
  return questions;
}

/**
 * The per-run name a floor or room got from the Areas steps' verbs, which
 * keep it in session state as `<kind>:<name in the step>` (see areas.ts).
 */
function placeName(ctx: VerbContext, kind: 'floor' | 'area', stepName: string): string {
  const place = ctx.state.get(`${kind}:${stepName}`) as { name?: string } | undefined;
  if (!place || typeof place.name !== 'string') throw new Error(`No ${kind} "${stepName}" was made in this scenario`);
  return place.name;
}

/** In an open picker, search `name` and pick the option whose lines include it (and `kind`). */
async function pickOption(ctx: VerbContext, name: string, kind: string | null, label: string) {
  const searchBox = target('input', { within: 'ha-picker-combo-box' });
  await waitFor(ctx, searchBox, 'Wait for the picker search');
  await type(ctx, searchBox, name, `Search for "${name}"`);
  const option = await until<{ css: string }>(
    ctx,
    `(ha) => {
      const options = ha.deepAll('ha-list-item-option', ha.deepAll('ha-picker-combo-box')[0] ?? document).filter(ha.visible);
      const lines = (o) => ha.text(o).split('\\n').map((l) => l.trim()).filter(Boolean);
      // with a kind, an entity in that place (its lines: name, room, kind);
      // without one, the place itself (a floor or room is one line).
      const hit = options.find((o) => ${JSON.stringify(kind)} === null
        ? lines(o).length === 1 && lines(o)[0] === ${JSON.stringify(name)}
        : lines(o).includes(${JSON.stringify(name)}) && lines(o).includes(${JSON.stringify(kind ?? '')}));
      const pathOf = ${PATH_OF};
      return { done: !!hit, css: hit ? pathOf(hit) : '' };
    }`,
    `Wait for "${name}" in the list`,
    10_000,
  );
  if (!option.satisfied || !option.data) throw new Error(`The picker offers nothing named "${name}"${kind ? ` of kind ${kind}` : ''}`);
  await press(ctx, target(option.data.css, { within: 'ha-picker-combo-box' }), label);
}

/** The automation id of the editor that is open now, from its address. */
async function currentAutomationId(ctx: VerbContext): Promise<string | null> {
  const { path } = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Read the automation address');
  const match = /\/config\/automation\/edit\/(\d+)$/.exec(path);
  return match ? match[1] : null;
}

// The automation list renders only the rows near the screen, so a name is
// looked up through the list's own search box, the way an owner with many
// automations finds one. A row is matched on its exact name.
// Its placeholder counts the list: "Search 1 automation", "Search 12 automations".
const LIST_SEARCH = target('input[placeholder$=" automations"], input[placeholder$=" automation"]', { within: 'ha-automation-picker' });
const listRow = (name: string) => target('div.mdc-data-table__row.clickable', { text: name, within: 'ha-automation-picker' });
// How long a name may take to show up after a search before it counts as not
// listed. Filtering runs off the main thread but finishes well inside this on
// a list of a few dozen automations; a longer bound only slows the
// "is gone" checks, which have to wait it out.
const ABSENT_AFTER_MS = 3_000;

async function searchList(ctx: VerbContext, term: string) {
  await goto(ctx, '/config/automation/dashboard', 'Open Automations');
  await waitFor(ctx, LIST_SEARCH, 'Wait for the automation list');
  await type(ctx, LIST_SEARCH, term, `Search for "${term}"`);
}

/** Whether each name is listed, searching for each one in turn. */
async function namesListed(ctx: VerbContext, names: string[]): Promise<boolean[]> {
  const found: boolean[] = [];
  for (const name of names) {
    await searchList(ctx, name);
    found.push(await appears(ctx, listRow(name), `Look for "${name}"`, 10_000));
  }
  return found;
}

/**
 * Whether a name is still listed, given time for the search to apply. With
 * no automations left, the list gives way to its "Start automating" page,
 * which has no search box: then nothing is listed.
 */
async function stillListed(ctx: VerbContext, name: string): Promise<boolean> {
  await goto(ctx, '/config/automation/dashboard', 'Open Automations');
  const page = await until<{ empty: boolean }>(
    ctx,
    `(ha) => {
      const picker = ha.deepAll('ha-automation-picker')[0];
      if (!picker) return { done: false, empty: false };
      const empty = ha.deepAll('[slot="empty"] h2', picker).some((h) => ha.visible(h) && ha.text(h) === 'Start automating');
      const search = ha.deepAll(${JSON.stringify(LIST_SEARCH.css)}, picker).some(ha.visible);
      return { done: empty || search, empty };
    }`,
    'Wait for the automation list, or its empty page',
    20_000,
  );
  if (!page.satisfied || !page.data) throw new Error('Automations showed neither its list nor its empty page');
  if (page.data.empty) return false;
  await type(ctx, LIST_SEARCH, name, `Search for "${name}"`);
  return appears(ctx, listRow(name), `Look for "${name}"`, ABSENT_AFTER_MS);
}

/** Whether Home Assistant itself still has an automation by this name (its REST states, read-only). */
async function inRecord(ctx: VerbContext, name: string): Promise<boolean> {
  const seen = await observe<{ count: number }>(
    ctx,
    '/api/states',
    `(states) => {
      const count = states.filter((s) => s.entity_id.startsWith('automation.') && s.attributes && s.attributes.friendly_name === ${JSON.stringify(name)}).length;
      return { done: count === 0, count };
    }`,
    `Ask Home Assistant whether "${name}" is gone`,
  );
  if (!seen.reachable || !seen.data) throw new Error("Home Assistant's states could not be read");
  return seen.data.count > 0;
}

/** Open the automation this scenario saved, fresh from the server. */
async function reopenAutomation(ctx: VerbContext): Promise<string> {
  const id = recorded(ctx, 'automationId', 'saved automation');
  await goto(ctx, `/config/automation/edit/${id}`, 'Open the automation');
  await waitFor(ctx, target(EDITOR_MENU, { within: AUTOMATION_EDITOR }), 'Wait for the automation editor');
  return id;
}

/**
 * Save an editor that has changes: the Save button shows unsaved changes,
 * is pressed, and then shows none. `hadChanges` false means the editor never
 * registered the edit, the cross-step failure seen after mode switches and
 * dialogs (frontend#54932, #53172).
 */
async function saveChanges(ctx: VerbContext, editor: string): Promise<{ hadChanges: boolean; saved: boolean }> {
  const hadChanges = await appears(ctx, target(`${SAVE_BUTTON}.dirty`, { within: editor }), 'Check the editor has unsaved changes', 5_000);
  await press(ctx, target(SAVE_BUTTON, { within: editor }), 'Press Save');
  const saved = await appears(ctx, target(`${SAVE_BUTTON}:not(.dirty)`, { within: editor }), 'Wait for the save', 10_000);
  return { hadChanges, saved };
}

/** Paste YAML over the open YAML editor (replacing its content). */
async function pasteYaml(ctx: VerbContext, lines: string[], label: string) {
  await paste(ctx, target('.cm-content', { within: 'ha-code-editor' }), [...lines, ''].join('\n'), label);
}

async function switchEditorToYaml(ctx: VerbContext, editor: string) {
  await editorMenu(ctx, editor, 'toggle_yaml_mode', 'Choose Edit in YAML');
  await waitFor(ctx, target('.cm-content', { within: 'ha-code-editor' }), 'Wait for the YAML editor');
}

export const verbs = {
  async createNew(ctx: VerbContext): Promise<{ editing: boolean }> {
    await goto(ctx, '/config/automation/dashboard', 'Open Automations');
    await press(ctx, target('ha-button', { text: 'Create automation', within: 'ha-automation-picker' }), 'Press Create automation');
    await waitFor(ctx, target('ha-list-item', { textIncludes: 'Create new automation', within: 'ha-dialog-new-automation' }), 'Wait for the new automation dialog');
    await press(ctx, target('ha-list-item', { textIncludes: 'Create new automation', within: 'ha-dialog-new-automation' }), 'Start from scratch');
    const editing = await waitForPath(ctx, '/config/automation/edit/new$', 'Wait for the empty editor', 10_000);
    return { editing };
  },

  async switchToYaml(ctx: VerbContext): Promise<{ yaml: boolean }> {
    await switchEditorToYaml(ctx, AUTOMATION_EDITOR);
    return { yaml: true };
  },

  async switchToVisual(ctx: VerbContext): Promise<{ visual: boolean }> {
    await editorMenu(ctx, AUTOMATION_EDITOR, 'toggle_yaml_mode', 'Choose Edit in visual editor');
    await waitFor(ctx, target('ha-button', { text: 'Add trigger', within: AUTOMATION_EDITOR }), 'Wait for the visual editor');
    return { visual: true };
  },

  async pasteNamed(ctx: VerbContext, body?: { name?: string }): Promise<{ pasted: boolean; name: string }> {
    if (!body?.name) throw new Error('pasteNamed needs the automation name');
    const name = unique(body.name);
    // The issue's own reproduction: a complete, valid automation whose
    // `alias:` is already set, pasted over the editor's starter YAML.
    const yaml = [
      `alias: "${name}"`,
      'description: "Pasted from notes"',
      'triggers:',
      '  - trigger: sun',
      '    event: sunset',
      'conditions: []',
      'actions:',
      '  - action: light.turn_on',
      '    target:',
      '      entity_id: light.kitchen_lights',
      'mode: single',
      '',
    ].join('\n');
    await paste(ctx, target('.cm-content', { within: 'ha-code-editor' }), yaml, 'Paste the automation YAML');
    ctx.state.set('automationName', name);
    return { pasted: true, name };
  },

  // A two-step automation whose first step fails when it runs: no thermostat
  // accepts 1000 °C, so HA rejects the call at run time (a runtime error,
  // which "Continue on error" may skip; a malformed step would stop the run
  // regardless). The second step turns off `light`.
  async pasteFailingThenLightOff(ctx: VerbContext, body?: { name?: string; light?: string }): Promise<{ pasted: boolean }> {
    const { name, light } = need('pasteFailingThenLightOff', body, 'name', 'light');
    const named = unique(name as string);
    const lightId = await entityIdFor(ctx, light as string, 'light');
    await pasteYaml(
      ctx,
      [
        `alias: "${named}"`,
        'description: ""',
        'triggers: []',
        'conditions: []',
        'actions:',
        '  - action: climate.set_temperature',
        '    target:',
        '      entity_id: climate.hvac',
        '    data:',
        '      temperature: 1000',
        '  - action: light.turn_off',
        '    target:',
        `      entity_id: ${lightId}`,
        'mode: single',
      ],
      'Paste the automation YAML',
    );
    ctx.state.set('automationName', named);
    return { pasted: true };
  },

  // Saves the way a person would: press Save and, if HA asks to confirm the
  // name, accept the name it already shows. On a fixed release no dialog
  // appears (the alias is already there); on the regressed one the dialog's
  // confirm button stays disabled, which is exactly what `nameConfirmable`
  // reports.
  // `id` is the saved automation's id, for a step another persona takes
  // (exported by the step file as AUTOMATION_ID).
  async saveKeepingName(ctx: VerbContext): Promise<{ saved: boolean; askedForName: boolean; nameConfirmable: boolean | null; id: string | null }> {
    await press(ctx, target(SAVE_BUTTON, { within: AUTOMATION_EDITOR }), 'Press Save');
    // Saving a new automation navigates to its id; give it a few seconds
    // before deciding HA is asking a question instead.
    if (await waitForPath(ctx, SAVED_PATH, 'Wait for the save', 5_000)) {
      const id = await currentAutomationId(ctx);
      if (id) ctx.state.set('automationId', id);
      return { saved: true, askedForName: false, nameConfirmable: null, id };
    }
    const dialog = await read<{ shown: boolean; confirmEnabled: boolean }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${SAVE_DIALOG}').find((d) => ha.deepAll('ha-dialog, wa-dialog, dialog', d).some(ha.visible));
        if (!dialog) return { shown: false, confirmEnabled: false };
        const confirm = ha.deepAll('ha-button[slot="primaryAction"]', dialog).find(ha.visible);
        return { shown: true, confirmEnabled: !!confirm && !ha.disabled(confirm) };
      }`,
      'Read the name dialog',
    );
    if (!dialog.shown) return { saved: false, askedForName: false, nameConfirmable: null, id: null };
    if (!dialog.confirmEnabled) return { saved: false, askedForName: true, nameConfirmable: false, id: null };
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: SAVE_DIALOG }), 'Confirm the suggested name');
    const saved = await waitForPath(ctx, SAVED_PATH, 'Wait for the save', 10_000);
    const id = saved ? await currentAutomationId(ctx) : null;
    if (id) ctx.state.set('automationId', id);
    return { saved, askedForName: true, nameConfirmable: true, id };
  },

  async listed(ctx: VerbContext): Promise<{ name: string; listed: boolean }> {
    const name = recorded(ctx, 'automationName', 'automation name');
    const [listed] = await namesListed(ctx, [name]);
    return { name, listed };
  },

  // --- Building an automation from plain choices (the visual editor). ---

  async addTrigger(ctx: VerbContext, body?: { search?: string; choice?: string; target?: string; kind?: string }): Promise<{ added: boolean }> {
    const { search, choice, target: name, kind } = need('addTrigger', body, 'search', 'choice', 'target', 'kind');
    await addStep(ctx, AUTOMATION_EDITOR, 'trigger', search as string, choice as string);
    await chooseTarget(ctx, SIDEBAR, name as string, kind as string);
    return { added: true };
  },

  async addCondition(ctx: VerbContext, body?: { search?: string; choice?: string; target?: string; kind?: string }): Promise<{ added: boolean }> {
    const { search, choice, target: name, kind } = need('addCondition', body, 'search', 'choice', 'target', 'kind');
    await addStep(ctx, AUTOMATION_EDITOR, 'condition', search as string, choice as string);
    await chooseTarget(ctx, SIDEBAR, name as string, kind as string);
    return { added: true };
  },

  async addAction(ctx: VerbContext, body?: { search?: string; choice?: string; target?: string; kind?: string }): Promise<{ added: boolean }> {
    const { search, choice, target: name, kind } = need('addAction', body, 'search', 'choice', 'target', 'kind');
    await addStep(ctx, AUTOMATION_EDITOR, 'action', search as string, choice as string);
    await chooseTarget(ctx, SIDEBAR, name as string, kind as string);
    return { added: true };
  },

  // Saves a new automation that has no name yet: HA asks for one first.
  async saveAs(ctx: VerbContext, body?: { name?: string }): Promise<{ saved: boolean; name: string }> {
    const { name } = need('saveAs', body, 'name');
    const named = unique(name as string);
    await press(ctx, target(SAVE_BUTTON, { within: AUTOMATION_EDITOR }), 'Press Save');
    const nameField = target('input', { within: SAVE_DIALOG });
    await waitFor(ctx, nameField, 'Wait for HA to ask for a name');
    await type(ctx, nameField, named, 'Name the automation');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: SAVE_DIALOG }), 'Save with that name');
    const saved = await waitForPath(ctx, SAVED_PATH, 'Wait for the save', 10_000);
    const id = saved ? await currentAutomationId(ctx) : null;
    ctx.state.set('automationName', named);
    if (id) ctx.state.set('automationId', id);
    return { saved: saved && id !== null, name: named };
  },

  // --- Changing a saved automation. ---

  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    await reopenAutomation(ctx);
    return { opened: true };
  },

  async save(ctx: VerbContext): Promise<{ hadChanges: boolean; saved: boolean }> {
    return saveChanges(ctx, AUTOMATION_EDITOR);
  },

  async rename(ctx: VerbContext, body?: { name?: string }): Promise<{ renamed: boolean }> {
    const { name } = need('rename', body, 'name');
    const previous = recorded(ctx, 'automationName', 'automation name');
    // Keep this run's tag: the new name is as unique as the old one.
    const named = `${name as string} ${previous.split(' ').pop()}`;
    await editorMenu(ctx, AUTOMATION_EDITOR, 'rename', 'Choose Rename');
    const nameField = target('input', { within: SAVE_DIALOG });
    await waitFor(ctx, nameField, 'Wait for the rename dialog');
    await type(ctx, nameField, named, 'Type the new name');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: SAVE_DIALOG }), 'Press Rename');
    const renamed = await appears(ctx, target('*', { text: named, within: 'hass-subpage' }), 'Wait for the new name in the header', 5_000);
    ctx.state.set('previousName', previous);
    ctx.state.set('automationName', named);
    return { renamed };
  },

  async renamedListed(ctx: VerbContext): Promise<{ newListed: boolean; oldListed: boolean }> {
    const current = recorded(ctx, 'automationName', 'automation name');
    const previous = recorded(ctx, 'previousName', 'previous name');
    const [newListed] = await namesListed(ctx, [current]);
    return { newListed, oldListed: await stillListed(ctx, previous) };
  },

  async remove(ctx: VerbContext): Promise<{ removed: boolean }> {
    await editorMenu(ctx, AUTOMATION_EDITOR, 'delete', 'Choose Delete');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: PROMPT }), 'Confirm the delete');
    const removed = await waitForPath(ctx, '/config/automation/dashboard', 'Wait to land back on the list', 10_000);
    return { removed };
  },

  async goneFromList(ctx: VerbContext): Promise<{ listed: boolean; inRecord: boolean }> {
    const name = recorded(ctx, 'automationName', 'automation name');
    return { listed: await stillListed(ctx, name), inRecord: await inRecord(ctx, name) };
  },

  async duplicate(ctx: VerbContext): Promise<{ copying: boolean }> {
    ctx.state.set('originalName', recorded(ctx, 'automationName', 'automation name'));
    ctx.state.set('originalId', recorded(ctx, 'automationId', 'saved automation'));
    await editorMenu(ctx, AUTOMATION_EDITOR, 'duplicate', 'Choose Duplicate');
    const copying = await waitForPath(ctx, '/config/automation/edit/new$', 'Wait for the copy to open', 10_000);
    return { copying };
  },

  async bothListed(ctx: VerbContext): Promise<{ originalListed: boolean; copyListed: boolean; distinct: boolean }> {
    const original = recorded(ctx, 'originalName', 'original automation');
    const copy = recorded(ctx, 'automationName', 'copy');
    const [originalListed, copyListed] = await namesListed(ctx, [original, copy]);
    return { originalListed, copyListed, distinct: recorded(ctx, 'originalId', 'original') !== recorded(ctx, 'automationId', 'copy') };
  },

  // Editor menu > Assign category, creating the category from the picker.
  async fileUnderNewCategory(ctx: VerbContext, body?: { category?: string }): Promise<{ filed: boolean }> {
    const { category } = need('fileUnderNewCategory', body, 'category');
    const named = unique(category as string);
    await editorMenu(ctx, AUTOMATION_EDITOR, 'category', 'Choose Assign category');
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
    ctx.state.set('categoryName', named);
    return { filed: true };
  },

  async filterByCategory(ctx: VerbContext): Promise<{ filtered: boolean }> {
    const category = recorded(ctx, 'categoryName', 'category');
    await goto(ctx, '/config/automation/dashboard', 'Open Automations');
    await waitFor(ctx, LIST_SEARCH, 'Wait for the automation list');
    await press(ctx, target('ha-assist-chip', { within: 'ha-filter-pane-chip' }), 'Open the filters');
    await press(ctx, target('div[slot="header"]', { text: 'Categories', within: 'ha-filter-categories' }), 'Open Categories');
    const option = target('ha-list-item-option', { text: category, within: 'ha-filter-categories' });
    await waitFor(ctx, option, `Wait for the ${category} category`);
    await press(ctx, option, `Filter by ${category}`);
    return { filtered: true };
  },

  // With the filter on, the search box counts what is left ("Search 1
  // automation"), and the list groups automations under their category's
  // heading: the automation counts as filed when its row sits below that
  // heading with no other heading in between.
  async underCategory(ctx: VerbContext): Promise<{ onlyOneLeft: boolean; headingShown: boolean; underIt: boolean }> {
    const category = recorded(ctx, 'categoryName', 'category');
    const name = recorded(ctx, 'automationName', 'automation name');
    const onlyOneLeft = await appears(ctx, target('input[placeholder="Search 1 automation"]', { within: 'ha-automation-picker' }), 'Wait for the filter to leave one automation', 10_000);
    const headingShown = await appears(ctx, target('div.mdc-data-table__row.group-header-row', { text: category, within: 'ha-automation-picker' }), `Wait for the ${category} heading`, 10_000);
    const rowShown = await appears(ctx, listRow(name), `Wait for ${name}`, 10_000);
    if (!headingShown || !rowShown) return { onlyOneLeft, headingShown, underIt: false };
    const { underIt } = await read<{ underIt: boolean }>(
      ctx,
      `(ha) => {
        const picker = ha.deepAll('ha-automation-picker')[0] ?? document;
        const top = (el) => el.getBoundingClientRect().top;
        const headings = ha.deepAll('div.mdc-data-table__row.group-header-row', picker).filter(ha.visible);
        const heading = headings.find((h) => ha.text(h) === ${JSON.stringify(category)});
        const row = ha.deepAll('div.mdc-data-table__row.clickable', picker).filter(ha.visible)
          .find((r) => ha.text(r).split('\\n').map((l) => l.trim()).includes(${JSON.stringify(name)}));
        if (!heading || !row) return { underIt: false };
        const between = headings.some((h) => h !== heading && top(h) > top(heading) && top(h) < top(row));
        return { underIt: top(row) > top(heading) && !between };
      }`,
      'Read where the automation is listed',
    );
    return { onlyOneLeft, headingShown, underIt };
  },

  async setEnabled(ctx: VerbContext, body?: { enabled?: string }): Promise<{ enabled: boolean }> {
    const { enabled } = need('setEnabled', body, 'enabled');
    const wanted = enabled === 'yes';
    await editorMenu(ctx, AUTOMATION_EDITOR, 'disable', wanted ? 'Choose Enable' : 'Choose Disable');
    // A disabled automation's editor says so in a banner with an Enable
    // button. Its disappearing is not waitable, so enabling is judged by what
    // the automation does next, not by this verb.
    if (wanted) return { enabled: true };
    const banner = await appears(ctx, target('ha-button', { text: 'Enable', within: 'ha-alert' }), 'Wait for the disabled banner', 5_000);
    return { enabled: !banner };
  },

  // "Last triggered" from the automation's own dialog: "Never" until it runs.
  async lastTriggered(ctx: VerbContext): Promise<{ never: boolean; shown: string }> {
    const name = recorded(ctx, 'automationName', 'automation name');
    const id = await entityIdFor(ctx, name, 'automation');
    await openEntity(ctx, id, target('ha-button', { text: 'Run actions', within: MORE_INFO }), `Open ${name}`);
    const { shown } = await read<{ shown: string }>(
      ctx,
      `(ha) => {
        const row = ha.deepAll('div', ha.deepAll('${MORE_INFO}')[0] ?? document).filter(ha.visible).find((d) => ha.text(d).startsWith('Last triggered:'));
        return { shown: row ? ha.text(row).replace('Last triggered:', '').trim() : '' };
      }`,
      'Read when it last ran',
    );
    return { never: shown === 'Never', shown };
  },

  // --- Running it and reading what it did. ---

  async run(ctx: VerbContext): Promise<{ started: boolean }> {
    await editorMenu(ctx, AUTOMATION_EDITOR, 'run', 'Choose Run actions');
    return { started: true };
  },

  // The automation's most recent run, from its trace: each step HA drew, with
  // the outcome it announces ("Turn on light, executed"). `steps` lists the
  // ones that must appear; `seen[i]` says whether steps[i] did.
  async lastRun(ctx: VerbContext, body?: { steps?: string[] }): Promise<{ traced: boolean; seen: boolean[]; drawn: string }> {
    const { steps } = need('lastRun', body, 'steps');
    const id = recorded(ctx, 'automationId', 'saved automation');
    await goto(ctx, `/config/automation/trace/${id}`, 'Open the automation traces');
    const traced = await appears(ctx, target('hat-graph-node', { within: 'ha-automation-trace' }), 'Wait for the last run', 10_000);
    const { drawn } = await read<{ drawn: string[] }>(
      ctx,
      `(ha) => ({ drawn: ha.deepAll('hat-graph-node', ha.deepAll('ha-automation-trace')[0] ?? document).map((n) => n.getAttribute('aria-label') ?? '').filter(Boolean) })`,
      'Read the steps of the last run',
    );
    // A step ending in "*" matches by prefix, for steps whose name carries a
    // per-run tag (a tag's name).
    const matches = (step: string) =>
      step.endsWith('*') ? drawn.some((label) => label.startsWith(step.slice(0, -1))) : drawn.includes(step);
    return { traced, seen: (steps as string[]).map(matches), drawn: drawn.join(' | ') };
  },

  // --- Step options: continue on error, notes. ---

  async continueOnError(ctx: VerbContext, body?: { step?: string }): Promise<{ marked: boolean }> {
    const { step } = need('continueOnError', body, 'step');
    await reopenAutomation(ctx);
    const row = await rowFor(ctx, 'ha-automation-action-row', step as string);
    await rowMenu(ctx, row, 'continue_on_error', 'Choose Continue on error');
    // The row then carries an icon whose tooltip says the next action still runs.
    const marked = await appears(ctx, target('ha-svg-icon#svg-icon', { within: row }), 'Wait for the step to show it continues on error', 5_000);
    return { marked };
  },

  async addNote(ctx: VerbContext, body?: { step?: string; note?: string }): Promise<{ noted: boolean }> {
    const { step, note } = need('addNote', body, 'step', 'note');
    const row = await rowFor(ctx, 'ha-automation-action-row', step as string);
    await rowMenu(ctx, row, 'edit_note', 'Choose Add note');
    const field = target('textarea', { within: PROMPT });
    await waitFor(ctx, field, 'Wait for the note dialog');
    await type(ctx, field, note as string, 'Write the note');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: PROMPT }), 'Keep the note');
    const noted = await appears(ctx, target('ha-svg-icon#note-icon', { within: row }), 'Wait for the note icon on the step', 5_000);
    return { noted };
  },

  // Reopens the automation and reads the note a step shows (its note icon's
  // tooltip, which is what hovering the icon displays).
  async noteOn(ctx: VerbContext, body?: { step?: string; note?: string }): Promise<{ hasNote: boolean; sameNote: boolean }> {
    const { step, note } = need('noteOn', body, 'step', 'note');
    await reopenAutomation(ctx);
    const row = await rowFor(ctx, 'ha-automation-action-row', step as string);
    const hasNote = await appears(ctx, target('ha-svg-icon#note-icon', { within: row }), 'Wait for the note icon on the step', 5_000);
    const { shown } = await read<{ shown: string }>(
      ctx,
      `(ha) => {
        const tip = ha.deepAll('ha-tooltip[for="note-icon"]', ha.deepAll(${JSON.stringify(row)})[0] ?? document)[0];
        return { shown: tip ? tip.textContent.trim() : '' };
      }`,
      'Read the note',
    );
    return { hasNote, sameNote: shown === note };
  },

  // --- Conditions that test themselves while you edit (2026.6). ---

  async conditionStatus(ctx: VerbContext, body?: { expected?: string }): Promise<{ status: string }> {
    const { expected } = need('conditionStatus', body, 'expected');
    // The live result is a small badge on the condition's icon; its
    // accessible name is the sentence a screen reader and tooltip give.
    await appears(ctx, target(`[role="status"][aria-label="${expected}"]`, { within: 'ha-automation-condition-row' }), `Wait for "${expected}"`, 10_000);
    const { status } = await read<{ status: string }>(
      ctx,
      `(ha) => {
        const badge = ha.deepAll('[role="status"]', ha.deepAll('ha-automation-condition-row')[0] ?? document)[0];
        return { status: badge?.getAttribute('aria-label') ?? '' };
      }`,
      'Read whether the condition passes',
    );
    return { status };
  },

  // Opens the switch from the condition that names it (its chip in the row),
  // so the editor stays open behind the switch's dialog.
  async switchFromCondition(ctx: VerbContext, body?: { switch?: string; on?: string }): Promise<{ done: boolean }> {
    const { switch: name, on } = need('switchFromCondition', body, 'switch', 'on');
    await press(ctx, target('button.target', { text: name as string, within: 'ha-automation-condition-row' }), `Open ${name} from the condition`);
    await waitFor(ctx, STATE_LINE(), `Wait for ${name}'s dialog`);
    return { done: await setSwitchInDialog(ctx, name as string, on === 'yes') };
  },

  // --- Blueprints. ---

  async createFromBlueprint(ctx: VerbContext, body?: { blueprint?: string }): Promise<{ editing: boolean }> {
    const { blueprint } = need('createFromBlueprint', body, 'blueprint');
    await goto(ctx, '/config/automation/dashboard', 'Open Automations');
    await press(ctx, target('ha-button', { text: 'Create automation', within: 'ha-automation-picker' }), 'Press Create automation');
    const choice = target('ha-list-item', { textIncludes: blueprint as string, within: 'ha-dialog-new-automation' });
    await waitFor(ctx, choice, 'Wait for the new automation dialog');
    await press(ctx, choice, `Start from the ${blueprint} blueprint`);
    const editing = await appears(ctx, target('ha-settings-row', { within: BLUEPRINT_FORM }), 'Wait for the blueprint form', 10_000);
    return { editing };
  },

  async blueprintEntity(ctx: VerbContext, body?: { name?: string; kind?: string }): Promise<{ chosen: boolean }> {
    const { name, kind } = need('blueprintEntity', body, 'name', 'kind');
    await press(ctx, target('ha-combo-box-item', { textIncludes: 'Select an entity', within: BLUEPRINT_FORM }), 'Open the entity picker');
    await pickEntity(ctx, name as string, kind as string);
    const chosen = await appears(ctx, target('ha-combo-box-item', { textIncludes: name as string, within: BLUEPRINT_FORM }), `Wait for ${name} to be chosen`, 5_000);
    return { chosen };
  },

  async blueprintTarget(ctx: VerbContext, body?: { name?: string; kind?: string }): Promise<{ chosen: boolean }> {
    const { name, kind } = need('blueprintTarget', body, 'name', 'kind');
    await chooseTarget(ctx, BLUEPRINT_FORM, name as string, kind as string);
    return { chosen: true };
  },

  async takeControl(ctx: VerbContext): Promise<{ editable: boolean; hadChanges: boolean; saved: boolean }> {
    await editorMenu(ctx, AUTOMATION_EDITOR, 'take_control', 'Choose Take control');
    await press(ctx, target('ha-button', { text: 'Yes', within: 'ha-alert' }), 'Confirm taking control');
    const editable = await appears(ctx, target('ha-button', { text: 'Add trigger', within: AUTOMATION_EDITOR }), 'Wait for the editable steps', 10_000);
    const { hadChanges, saved } = await saveChanges(ctx, AUTOMATION_EDITOR);
    return { editable, hadChanges, saved };
  },

  // Reopens the automation and reads its steps: each row's name and the
  // entities it names.
  async ownSteps(ctx: VerbContext, body?: { trigger?: string; sensor?: string; action?: string; light?: string }): Promise<{ blueprintGone: boolean; triggerShown: boolean; actionShown: boolean; steps: string }> {
    const { trigger, sensor, action, light } = need('ownSteps', body, 'trigger', 'sensor', 'action', 'light');
    await reopenAutomation(ctx);
    await appears(ctx, target('h3[slot="header"]', { within: 'ha-automation-trigger-row' }), 'Wait for the steps', 10_000);
    const { blueprintGone, rows } = await read<{ blueprintGone: boolean; rows: string[] }>(
      ctx,
      `(ha) => ({
        blueprintGone: !ha.deepAll('${BLUEPRINT_FORM}').some(ha.visible),
        rows: ha.deepAll('ha-automation-trigger-row, ha-automation-action-row').filter(ha.visible).map((row) => {
          const h = ha.deepAll('h3[slot="header"]', row)[0];
          const chips = ha.deepAll('button.target', row).map(ha.text);
          return row.tagName.toLowerCase() + ': ' + (h ? ha.text(h) : '') + ' [' + chips.join(', ') + ']';
        }),
      })`,
      'Read the steps',
    );
    const has = (tag: string, header: string, entity: string) =>
      rows.some((row) => row.startsWith(`${tag}: ${header}`) && row.includes(entity));
    return {
      blueprintGone,
      triggerShown: has('ha-automation-trigger-row', trigger as string, sensor as string),
      actionShown: has('ha-automation-action-row', action as string, light as string),
      steps: rows.join(' | '),
    };
  },

  // --- Scenes. ---

  async createScene(ctx: VerbContext, body?: { name?: string; entity?: string; kind?: string }): Promise<{ saved: boolean }> {
    const { name, entity, kind } = need('createScene', body, 'name', 'entity', 'kind');
    const named = unique(name as string);
    await goto(ctx, '/config/scene/dashboard', 'Open Scenes');
    await press(ctx, target(SAVE_BUTTON, { text: 'Create scene', within: 'ha-scene-dashboard' }), 'Press Create scene');
    const picker = target('ha-combo-box-item', { textIncludes: 'Select an entity', within: SCENE_EDITOR });
    await waitFor(ctx, picker, 'Wait for the scene editor');
    await press(ctx, picker, 'Add an entity');
    await pickEntity(ctx, entity as string, kind as string);
    await waitFor(ctx, target('ha-list-item', { textIncludes: entity as string, within: SCENE_EDITOR }), `Wait for ${entity} in the scene`);
    await press(ctx, target(SAVE_BUTTON, { within: SCENE_EDITOR }), 'Press Save');
    const nameField = target('input', { within: 'ha-dialog-scene-save' });
    await waitFor(ctx, nameField, 'Wait for HA to ask for a name');
    await type(ctx, nameField, named, 'Name the scene');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'ha-dialog-scene-save' }), 'Save with that name');
    const saved = await waitForPath(ctx, '/config/scene/edit/\\d+$', 'Wait for the save', 10_000);
    ctx.state.set('sceneName', named);
    return { saved };
  },

  async activateScene(ctx: VerbContext): Promise<{ activated: boolean }> {
    const name = recorded(ctx, 'sceneName', 'scene');
    const id = await entityIdFor(ctx, name, 'scene');
    const activate = target('ha-button', { text: 'Activate', within: MORE_INFO });
    await openEntity(ctx, id, activate, `Open the ${name} scene`);
    await press(ctx, activate, `Activate ${name}`);
    return { activated: true };
  },

  // --- Scripts. ---

  async createNewScript(ctx: VerbContext): Promise<{ editing: boolean }> {
    await goto(ctx, '/config/script/dashboard', 'Open Scripts');
    await press(ctx, target(SAVE_BUTTON, { text: 'Create script', within: 'ha-script-picker' }), 'Press Create script');
    const scratch = target('ha-list-item', { textIncludes: 'Create new script', within: 'ha-dialog-new-automation' });
    await waitFor(ctx, scratch, 'Wait for the new script dialog');
    await press(ctx, scratch, 'Start from scratch');
    const editing = await waitForPath(ctx, '/config/script/edit/new$', 'Wait for the empty editor', 10_000);
    return { editing };
  },

  // A script with one required "Message" field that shows the message on a
  // text display, pasted in YAML the way scripts get shared.
  async pasteMessageScript(ctx: VerbContext, body?: { name?: string; display?: string }): Promise<{ pasted: boolean }> {
    const { name, display } = need('pasteMessageScript', body, 'name', 'display');
    const named = unique(name as string);
    const displayId = await entityIdFor(ctx, display as string, 'text');
    await switchEditorToYaml(ctx, SCRIPT_EDITOR);
    await pasteYaml(
      ctx,
      [
        `alias: "${named}"`,
        'fields:',
        '  message:',
        '    name: Message',
        '    required: true',
        '    selector:',
        '      text: {}',
        'sequence:',
        '  - action: text.set_value',
        '    target:',
        `      entity_id: ${displayId}`,
        '    data:',
        '      value: "{{ message }}"',
        'mode: single',
      ],
      'Paste the script YAML',
    );
    ctx.state.set('scriptName', named);
    return { pasted: true };
  },

  async saveScript(ctx: VerbContext): Promise<{ saved: boolean }> {
    await press(ctx, target(SAVE_BUTTON, { within: SCRIPT_EDITOR }), 'Press Save');
    const saved = await waitForPath(ctx, '/config/script/edit/(?!new$)[a-z0-9_]+$', 'Wait for the save', 10_000);
    return { saved };
  },

  // Runs the script from its own dialog, which asks for its fields first.
  async runScriptWith(ctx: VerbContext, body?: { message?: string }): Promise<{ ran: boolean }> {
    const { message } = need('runScriptWith', body, 'message');
    const name = recorded(ctx, 'scriptName', 'script');
    const words = unique(message as string);
    const id = await entityIdFor(ctx, name, 'script');
    const field = target('input', { within: MORE_INFO });
    await openEntity(ctx, id, field, `Open the ${name} script`);
    await type(ctx, field, words, 'Type the message');
    await press(ctx, target('ha-control-button', { text: 'Run', within: MORE_INFO }), 'Press Run');
    ctx.state.set('message', words);
    return { ran: true };
  },

  async displayShows(ctx: VerbContext, body?: { display?: string }): Promise<{ shown: string; showsMessage: boolean }> {
    const { display } = need('displayShows', body, 'display');
    const message = recorded(ctx, 'message', 'message');
    const id = await entityIdFor(ctx, display as string, 'text');
    await openEntity(ctx, id, target('input', { within: MORE_INFO }), `Open the ${display} display`);
    const { shown } = await read<{ shown: string }>(
      ctx,
      `(ha) => ({ shown: ha.deepAll('input', ha.deepAll('${MORE_INFO}')[0] ?? document).find(ha.visible)?.value ?? '' })`,
      'Read the display',
    );
    return { shown, showsMessage: shown === message };
  },

  // --- Automations set up from YAML ---

  // A saved automation built from a short description: what starts it, what
  // must hold, what it does. Pasted as YAML into a new automation, the way an
  // owner pastes one they wrote down; the name gets a per-run tag. Devices
  // are named as the owner sees them and resolved to entity ids here.
  async pasteAutomation(ctx: VerbContext, body?: AutomationSpec): Promise<{ pasted: boolean }> {
    const spec = need('pasteAutomation', body, 'name', 'start');
    const named = unique(spec.name as string);
    const lines = await automationYaml(ctx, { ...spec, name: named });
    await pasteYaml(ctx, lines, 'Paste the automation YAML');
    ctx.state.set('automationName', named);
    return { pasted: true };
  },

  // --- The visual editor. ---

  // A trigger that needs no target, e.g. "Sunset".
  async addPlainTrigger(ctx: VerbContext, body?: { search?: string; choice?: string }): Promise<{ added: boolean }> {
    const { search, choice } = need('addPlainTrigger', body, 'search', 'choice');
    await addStep(ctx, AUTOMATION_EDITOR, 'trigger', search as string, choice as string);
    return { added: true };
  },

  // "Numeric state crossed threshold" on one sensor, below a fixed number.
  async addBelowTrigger(ctx: VerbContext, body?: { sensor?: string; below?: string }): Promise<{ added: boolean; belowTyped: boolean }> {
    const { sensor, below } = need('addBelowTrigger', body, 'sensor', 'below');
    await addStep(ctx, AUTOMATION_EDITOR, 'trigger', 'numeric', 'Numeric state crossed threshold');
    await press(ctx, target('ha-combo-box-item', { textIncludes: 'Select an entity', within: SIDEBAR }), 'Open the entity picker');
    await pickEntity(ctx, sensor as string, 'Sensor');
    await waitFor(ctx, target('ha-combo-box-item', { textIncludes: sensor as string, within: SIDEBAR }), `Wait for ${sensor} to be chosen`);
    const field = await formFieldInput(ctx, SIDEBAR, 'Below');
    await type(ctx, field, below as string, `Type ${below} as the "Below" threshold`);
    return { added: true, belowTyped: true };
  },

  // Reopens the automation, opens the numeric trigger on `sensor` and reads
  // what its "Below" field shows (frontend#53256 showed 0 as empty).
  async belowShown(ctx: VerbContext, body?: { sensor?: string; below?: string }): Promise<{ sensorShown: boolean; below: string; belowMatches: boolean }> {
    const { sensor, below: expected } = need('belowShown', body, 'sensor', 'below');
    await reopenAutomation(ctx);
    const row = await rowWhere(ctx, 'ha-automation-trigger-row', '', sensor as string, null);
    await openRow(ctx, row, 'Open the temperature trigger');
    const sensorShown = await appears(ctx, target('ha-combo-box-item', { textIncludes: sensor as string, within: SIDEBAR }), `Wait for ${sensor} in the trigger`, 10_000);
    const field = await formFieldInput(ctx, SIDEBAR, 'Below');
    const { below } = await read<{ below: string }>(
      ctx,
      `(ha) => { const input = ha.deepAll(${JSON.stringify(field.css)}, ha.deepAll(${JSON.stringify(field.within)})[0] ?? document).find(ha.visible); return { below: input ? String(input.value) : '' }; }`,
      'Read the Below field',
    );
    return { sensorShown, below, belowMatches: below !== '' && Number(below) === Number(expected) };
  },

  // Settings > Tools > States: set a sensor's reported value, the way an
  // owner tries out an automation that waits for a reading. The reading it
  // replaces is kept, so the scenario can put it back for everyone else
  // sharing this Home Assistant.
  async reportSensorValue(ctx: VerbContext, body?: { sensor?: string; value?: string }): Promise<{ reported: boolean }> {
    const { sensor, value } = need('reportSensorValue', body, 'sensor', 'value');
    const { id, state } = await entityNamed(ctx, sensor as string);
    if (ctx.state.get(`readingBefore:${id}`) === undefined) ctx.state.set(`readingBefore:${id}`, state);
    await setStateInTools(ctx, sensor as string, id, value as string);
    return { reported: await reported(ctx, id, value as string, 10_000) };
  },

  // Puts the sensor back to the reading it had before this scenario changed
  // it, the same way, and checks Home Assistant reports it again.
  async restoreSensorValue(ctx: VerbContext, body?: { sensor?: string }): Promise<{ before: string; restored: boolean }> {
    const { sensor } = need('restoreSensorValue', body, 'sensor');
    const { id } = await entityNamed(ctx, sensor as string);
    const before = recorded(ctx, `readingBefore:${id}`, `earlier ${sensor as string} reading`);
    await setStateInTools(ctx, sensor as string, id, before);
    return { before, restored: await reported(ctx, id, before, 10_000) };
  },

  // Flips back through the automation's recent runs (Trace timeline, then
  // "Older trace") for one whose start mentions `start` (an entity id, e.g.
  // the button or the sensor). Other scenarios press the same demo button,
  // so the latest run alone is not enough to tell.
  async ranStartedBy(ctx: VerbContext, body?: { device?: string }): Promise<{ found: boolean; starts: string }> {
    const { device } = need('ranStartedBy', body, 'device');
    const { id } = await entityNamed(ctx, device as string);
    const automation = recorded(ctx, 'automationId', 'saved automation');
    await goto(ctx, `/config/automation/trace/${automation}`, 'Open the automation traces');
    await waitFor(ctx, target('hat-graph-node', { within: 'ha-automation-trace' }), 'Wait for the last run', 10_000);
    await press(ctx, target('ha-tab-group-tab', { text: 'Trace timeline', within: 'ha-automation-trace' }), 'Open the trace timeline');
    const starts: string[] = [];
    // HA keeps the last 5 runs of an automation by default.
    for (let i = 0; i < 5; i += 1) {
      const line = await until<{ start: string }>(
        ctx,
        `(ha) => { const el = ha.deepAll('*', ha.deepAll('ha-automation-trace')[0] ?? document).find((e) => ha.visible(e) && e.children.length === 0 && ha.text(e).startsWith('Triggered by')); return { done: !!el, start: el ? ha.text(el) : '' }; }`,
        'Read what started this run',
        10_000,
      );
      const start = line.data?.start ?? '';
      if (starts.includes(start)) break;
      starts.push(start);
      if (start.includes(id)) return { found: true, starts: starts.join(' | ') };
      const older = target('ha-icon-button[label="Older trace"], ha-icon-button-prev', { within: 'ha-automation-trace' });
      if (!(await appears(ctx, older, 'Look for an older run', 1_000))) break;
      await press(ctx, older, 'Show the older run');
    }
    return { found: false, starts: starts.join(' | ') };
  },

  // Ticks the optional setting `field` of the step named `step`, in its
  // sidebar (e.g. "Color temperature" of "Turn on light").
  async tickOptional(ctx: VerbContext, body?: { step?: string; field?: string }): Promise<{ ticked: boolean }> {
    const { step, field } = need('tickOptional', body, 'step', 'field');
    const row = await rowFor(ctx, 'ha-automation-action-row', step as string);
    await openRow(ctx, row, `Open the ${step} step`);
    const settings = await rowWhere(ctx, 'ha-settings-row', field as string, null, SIDEBAR);
    await press(ctx, target('ha-checkbox', { within: settings }), `Tick ${field}`);
    const { ticked } = await read<{ ticked: boolean }>(
      ctx,
      `(ha) => { const box = ha.deepAll('ha-checkbox', ha.deepAll(${JSON.stringify(settings)}, ha.deepAll('${SIDEBAR}')[0] ?? document)[0] ?? document)[0]; return { ticked: !!box && box.checked === true }; }`,
      `Read whether ${field} is ticked`,
    );
    return { ticked };
  },

  // The Save button shows unsaved changes: pressing it would save them.
  async canSaveNow(ctx: VerbContext): Promise<{ changesToSave: boolean }> {
    return { changesToSave: await appears(ctx, target(`${SAVE_BUTTON}.dirty`, { within: AUTOMATION_EDITOR }), 'Look for unsaved changes on Save', 5_000) };
  },

  // --- Branching on what started it (the "Triggered by" condition). ---

  async openTriggeredBy(ctx: VerbContext): Promise<{ opened: boolean }> {
    const row = await rowWhere(ctx, 'ha-automation-condition-row', '', null, null);
    await openRow(ctx, row, 'Open the "Triggered by" condition');
    return { opened: await appears(ctx, target('span[slot="title"]', { text: 'Triggered by', within: SIDEBAR }), 'Wait for the Triggered by settings', 10_000) };
  },

  // The starts the condition offers, by the name each was given.
  async startsOffered(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ offered: string; bothOffered: boolean; onlyThose: boolean }> {
    const { first, second } = need('startsOffered', body, 'first', 'second');
    const { names } = await read<{ names: string[] }>(
      ctx,
      `(ha) => ({ names: ha.deepAll('ha-list-item-option', ha.deepAll('${SIDEBAR}')[0] ?? document).filter(ha.visible).map((o) => { const s = ha.deepAll('[slot="supporting-text"]', o)[0]; return s ? ha.text(s) : ''; }) })`,
      'Read the starts offered',
    );
    const wanted = [first as string, second as string];
    return { offered: names.join(' | '), bothOffered: wanted.every((n) => names.includes(n)), onlyThose: names.length === 2 && names.every((n) => wanted.includes(n)) };
  },

  // --- Changing what a step acts on, and leaving with unsaved changes. ---

  async retarget(ctx: VerbContext, body?: { from?: string; to?: string; kind?: string }): Promise<{ retargeted: boolean }> {
    const { from, to, kind } = need('retarget', body, 'from', 'to', 'kind');
    await reopenAutomation(ctx);
    const row = await rowWhere(ctx, 'ha-automation-action-row', '', from as string, null);
    await openRow(ctx, row, `Open the step that acts on ${from}`);
    await waitFor(ctx, target('ha-list-item-button', { text: from as string, within: SIDEBAR }), `Wait for ${from} as the target`);
    await press(ctx, target('ha-icon-button[slot="end"]', { within: 'ha-target-picker-item-row' }), `Remove ${from}`);
    await chooseTarget(ctx, SIDEBAR, to as string, kind as string);
    const fromGone = !(await appears(ctx, target('ha-list-item-button', { text: from as string, within: SIDEBAR }), `Check ${from} is no longer a target`, 1_000));
    return { retargeted: fromGone };
  },

  // Makes a change (switches off the first step) and presses the editor's
  // back arrow without saving.
  async changeAndLeave(ctx: VerbContext): Promise<{ changed: boolean }> {
    await reopenAutomation(ctx);
    await rowMenu(ctx, 'ha-automation-action-row:nth-of-type(1)', 'disable', 'Choose Disable on the first step');
    const changed = await appears(ctx, target(`${SAVE_BUTTON}.dirty`, { within: AUTOMATION_EDITOR }), 'Wait for the unsaved change', 5_000);
    await press(ctx, target('ha-icon-button-arrow-prev', { within: AUTOMATION_EDITOR }), 'Press the back arrow');
    return { changed };
  },

  async askedToSave(ctx: VerbContext): Promise<{ asked: boolean; canDiscard: boolean; canSave: boolean; stayed: boolean }> {
    const asked = await appears(ctx, target('span[slot="title"]', { text: 'Save changes?', within: SAVE_DIALOG }), 'Wait for the question about unsaved changes', 10_000);
    const canDiscard = await appears(ctx, target('ha-button', { text: "Don't save", within: SAVE_DIALOG }), "Look for Don't save", 1_000);
    const canSave = await appears(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: SAVE_DIALOG }), 'Look for Save', 1_000);
    const id = recorded(ctx, 'automationId', 'saved automation');
    const stayed = await waitForPath(ctx, `/config/automation/edit/${id}$`, 'Check the editor is still open', 1_000);
    return { asked, canDiscard, canSave, stayed };
  },

  // --- Duplicates: change the copy, check the original. ---

  // The copy came from "has an automation named" (sunset turns on the
  // kitchen lights); its YAML is replaced with the same automation starting
  // at a fixed time instead.
  async copyStartsAt(ctx: VerbContext, body?: { time?: string }): Promise<{ hadChanges: boolean; saved: boolean }> {
    const { time } = need('copyStartsAt', body, 'time');
    const name = recorded(ctx, 'automationName', 'copy');
    await reopenAutomation(ctx);
    await switchEditorToYaml(ctx, AUTOMATION_EDITOR);
    await pasteYaml(ctx, [
      `alias: "${name}"`,
      'description: "Pasted from notes"',
      'triggers:',
      '  - trigger: time',
      `    at: "${time as string}:00"`,
      'conditions: []',
      'actions:',
      '  - action: light.turn_on',
      '    target:',
      '      entity_id: light.kitchen_lights',
      'mode: single',
    ], 'Paste the copy with its new start');
    return saveChanges(ctx, AUTOMATION_EDITOR);
  },

  // Reopens the copy or the original and reads its trigger's name.
  async startsWith(ctx: VerbContext, body?: { which?: string; expected?: string }): Promise<{ start: string; matches: boolean }> {
    const { which, expected } = need('startsWith', body, 'which', 'expected');
    const id = which === 'original' ? recorded(ctx, 'originalId', 'original automation') : recorded(ctx, 'automationId', 'copy');
    await goto(ctx, `/config/automation/edit/${id}`, `Open the ${which as string}`);
    const header = target('h3[slot="header"]', { within: 'ha-automation-trigger-row' });
    await waitFor(ctx, header, 'Wait for its start');
    const { start } = await read<{ start: string }>(
      ctx,
      `(ha) => { const h = ha.deepAll('h3[slot="header"]', ha.deepAll('ha-automation-trigger-row')[0] ?? document)[0]; return { start: h ? ha.text(h) : '' }; }`,
      'Read when it starts',
    );
    // "09:00" reads "9:00 AM" in a 12-hour locale.
    const time = /^(\d{2}):(\d{2})$/.exec(expected as string);
    const forms = time ? [expected as string, `${Number(time[1]) % 12 || 12}:${time[2]} ${Number(time[1]) < 12 ? 'AM' : 'PM'}`] : [expected as string];
    return { start, matches: forms.some((form) => start.includes(form)) };
  },

  // --- YAML round trip. ---

  async copyYaml(ctx: VerbContext): Promise<{ copied: boolean }> {
    await reopenAutomation(ctx);
    await switchEditorToYaml(ctx, AUTOMATION_EDITOR);
    const yaml = await yamlShown(ctx);
    ctx.state.set('copiedYaml', yaml);
    return { copied: yaml.includes('triggers:') };
  },

  async pasteCopied(ctx: VerbContext): Promise<{ pasted: boolean }> {
    await pasteYaml(ctx, [recorded(ctx, 'copiedYaml', 'copied YAML').replace(/\n$/, '')], 'Paste the copied YAML');
    return { pasted: true };
  },

  // Where the pasted parts landed in the visual editor.
  async pastedPlaces(ctx: VerbContext, body?: { start?: string; step?: string }): Promise<{ startUnderWhen: boolean; stepUnderThenDo: boolean; steps: number }> {
    const { start, step } = need('pastedPlaces', body, 'start', 'step');
    await waitFor(ctx, target('h3[slot="header"]', { within: 'ha-automation-trigger-row' }), 'Wait for the pasted start');
    const { triggers, actions } = await read<{ triggers: string[]; actions: string[] }>(
      ctx,
      `(ha) => {
        const headers = (tag) => ha.deepAll(tag).filter(ha.visible).map((row) => { const h = ha.deepAll('h3[slot="header"]', row)[0]; return h ? ha.text(h) : ''; });
        return { triggers: headers('ha-automation-trigger-row'), actions: headers('ha-automation-action-row') };
      }`,
      'Read the steps',
    );
    return { startUnderWhen: triggers.includes(start as string), stepUnderThenDo: actions.some((a) => a.startsWith(step as string)), steps: actions.length };
  },

  async variableKept(ctx: VerbContext, body?: { variable?: string }): Promise<{ kept: boolean }> {
    const { variable } = need('variableKept', body, 'variable');
    const yaml = await yamlShown(ctx);
    return { kept: /^variables:/m.test(yaml) && new RegExp(`^  ${variable as string}:`, 'm').test(yaml) };
  },

  // Moves the "- delay" line above the first step: a one-line move that
  // changes the order the steps run in.
  async moveYamlLine(ctx: VerbContext): Promise<{ moved: boolean }> {
    const lines = (await yamlShown(ctx)).replace(/\n$/, '').split('\n');
    const from = lines.findIndex((l) => l.startsWith('  - delay:'));
    const actions = lines.indexOf('actions:');
    if (from < 0 || actions < 0) throw new Error('The YAML has no delay line to move');
    const [line] = lines.splice(from, 1);
    lines.splice(actions + 1, 0, line);
    await pasteYaml(ctx, lines, 'Paste the YAML with the delay line moved up');
    return { moved: true };
  },

  // --- After taking control of a blueprint: add a step, check it stays. ---

  async addStepAgain(ctx: VerbContext, body?: { light?: string }): Promise<{ added: boolean; steps: number }> {
    const { light } = need('addStepAgain', body, 'light');
    const before = await stepCount(ctx);
    await addStep(ctx, AUTOMATION_EDITOR, 'action', 'turn on light', 'Turn on light');
    await chooseTarget(ctx, SIDEBAR, light as string, 'Light');
    ctx.state.set('stepsAfterAdding', String(before + 1));
    return { added: true, steps: before + 1 };
  },

  // Reads in place (after a reload): one more step than the blueprint had,
  // the last one turning on the light.
  async addedStepKept(ctx: VerbContext, body?: { light?: string }): Promise<{ steps: number; expected: number; countKept: boolean; lastIsTheAddedStep: boolean }> {
    const { light } = need('addedStepKept', body, 'light');
    await waitFor(ctx, target('h3[slot="header"]', { within: 'ha-automation-action-row' }), 'Wait for the steps');
    const { last } = await read<{ last: string }>(
      ctx,
      `(ha) => { const rows = ha.deepAll('ha-automation-action-row').filter(ha.visible); const row = rows[rows.length - 1]; if (!row) return { last: '' }; const h = ha.deepAll('h3[slot="header"]', row)[0]; return { last: (h ? ha.text(h) : '') + ' [' + ha.deepAll('button.target', row).map(ha.text).join(', ') + ']' }; }`,
      'Read the last step',
    );
    const steps = await stepCount(ctx);
    const expected = Number(recorded(ctx, 'stepsAfterAdding', 'added step'));
    return { steps, expected, countKept: steps === expected, lastIsTheAddedStep: last.startsWith('Turn on light') && last.includes(light as string) };
  },

  // --- The automation list: switch, run, organize. ---

  async setEnabledInList(ctx: VerbContext, body?: { enabled?: string }): Promise<{ shownOn: boolean }> {
    const { enabled } = need('setEnabledInList', body, 'enabled');
    const name = recorded(ctx, 'automationName', 'automation name');
    await searchList(ctx, name);
    await waitFor(ctx, listRow(name), `Wait for ${name}`);
    const row = await listRowCss(ctx, name);
    const wanted = enabled === 'yes';
    if ((await rowSwitchOn(ctx, row)) !== wanted) await press(ctx, target('ha-switch', { within: row }), `Turn ${name} ${wanted ? 'on' : 'off'}`);
    const { id } = await entityNamed(ctx, name);
    await reported(ctx, id, wanted ? 'on' : 'off', 10_000);
    return { shownOn: await rowSwitchOn(ctx, row) };
  },

  async onOffInList(ctx: VerbContext): Promise<{ shownOn: boolean }> {
    const name = recorded(ctx, 'automationName', 'automation name');
    await searchList(ctx, name);
    await waitFor(ctx, listRow(name), `Wait for ${name}`);
    return { shownOn: await rowSwitchOn(ctx, await listRowCss(ctx, name)) };
  },

  async runFromList(ctx: VerbContext): Promise<{ chosen: boolean }> {
    const name = recorded(ctx, 'automationName', 'automation name');
    await searchList(ctx, name);
    await waitFor(ctx, listRow(name), `Wait for ${name}`);
    const row = await listRowCss(ctx, name);
    await press(ctx, target('ha-icon-button', { within: row }), `Open the menu of ${name}`);
    await press(ctx, target('ha-dropdown-item[value="run_actions"]'), 'Choose Run actions');
    return { chosen: true };
  },

  // The row's "Last triggered" column says "now" right after a run.
  async justRanInList(ctx: VerbContext): Promise<{ justRan: boolean }> {
    const name = recorded(ctx, 'automationName', 'automation name');
    const ran = await until<{ when: string }>(
      ctx,
      `(ha) => {
        const row = ha.deepAll('div.mdc-data-table__row.clickable', ha.deepAll('ha-automation-picker')[0] ?? document)
          .filter(ha.visible).find((r) => ha.text(r).split('\\n').map((l) => l.trim()).includes(${JSON.stringify(name)}));
        const when = row ? ha.text(row).split('\\n').map((l) => l.trim()).filter((l) => l && l !== ${JSON.stringify(name)}).join(' ') : '';
        return { done: /\\bnow\\b|seconds? ago/.test(when), when };
      }`,
      `Wait for ${name} to show it just ran`,
      10_000,
    );
    return { justRan: ran.satisfied };
  },

  // Three automations sharing one per-run tag, so one search shows just them.
  async haveSeveral(ctx: VerbContext, body?: { first?: string; second?: string; third?: string }): Promise<{ created: number }> {
    const { first, second, third } = need('haveSeveral', body, 'first', 'second', 'third');
    const tag = randomBytes(2).toString('hex');
    const ids: Record<string, string> = {};
    for (const base of [first, second, third] as string[]) {
      const name = `${base} ${tag}`;
      await verbs.createNew(ctx);
      await switchEditorToYaml(ctx, AUTOMATION_EDITOR);
      await pasteYaml(ctx, [`alias: "${name}"`, 'description: ""', 'triggers:', '  - trigger: sun', '    event: sunset', 'conditions: []', 'actions: []', 'mode: single'], `Paste ${name}`);
      const saved = await verbs.saveKeepingName(ctx);
      if (!saved.saved || !saved.id) throw new Error(`${name} was not saved`);
      ids[base] = saved.id;
    }
    ctx.state.set('runTag', tag);
    ctx.state.set('automationIds', JSON.stringify(ids));
    return { created: Object.keys(ids).length };
  },

  async categorizeTwo(ctx: VerbContext, body?: { first?: string; second?: string; category?: string }): Promise<{ filed: number }> {
    const { first, second, category } = need('categorizeTwo', body, 'first', 'second', 'category');
    const named = `${category as string} ${recorded(ctx, 'runTag', 'run tag')}`;
    let filed = 0;
    for (const [i, base] of ([first, second] as string[]).entries()) {
      await openOneOf(ctx, base);
      await editorMenu(ctx, AUTOMATION_EDITOR, 'category', 'Choose Assign category');
      const picker = target('ha-combo-box-item', { within: 'dialog-assign-category' });
      await waitFor(ctx, picker, 'Wait for the category dialog');
      await press(ctx, picker, 'Open the category picker');
      await pickOrCreate(ctx, named, i === 0, 'dialog-category-registry-detail');
      await waitFor(ctx, target('ha-combo-box-item', { textIncludes: named, within: 'dialog-assign-category' }), 'Wait for the category to be chosen');
      await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-assign-category' }), 'Press Save');
      filed += 1;
    }
    ctx.state.set('categoryName', named);
    return { filed };
  },

  // Rename dialog > Add labels / Add area, creating the label or room on
  // the spot, then Save.
  async labelOrRoom(ctx: VerbContext, body?: { automation?: string; kind?: string; value?: string }): Promise<{ hadChanges: boolean; saved: boolean }> {
    const { automation, kind, value } = need('labelOrRoom', body, 'automation', 'kind', 'value');
    const named = `${value as string} ${recorded(ctx, 'runTag', 'run tag')}`;
    await openOneOf(ctx, automation as string);
    await editorMenu(ctx, AUTOMATION_EDITOR, 'rename', 'Choose Rename');
    await waitFor(ctx, target('input', { within: SAVE_DIALOG }), 'Wait for the rename dialog');
    if (kind === 'label') {
      await press(ctx, target('ha-assist-chip#labels', { within: SAVE_DIALOG }), 'Press Add labels');
      await press(ctx, target('ha-button#picker', { within: 'ha-label-picker' }), 'Press Add label');
      await pickOrCreate(ctx, named, true, 'dialog-label-detail');
      await waitFor(ctx, target('*', { text: named, within: 'ha-label-picker' }), 'Wait for the label on the automation');
    } else {
      await press(ctx, target('ha-assist-chip#area', { within: SAVE_DIALOG }), 'Press Add area');
      await press(ctx, target('ha-combo-box-item', { within: 'ha-area-picker' }), 'Open the area picker');
      await pickOrCreate(ctx, named, true, 'dialog-area-registry-detail');
      await waitFor(ctx, target('ha-combo-box-item', { textIncludes: named, within: 'ha-area-picker' }), 'Wait for the room on the automation');
    }
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: SAVE_DIALOG }), 'Press Rename');
    ctx.state.set(kind === 'label' ? 'labelName' : 'areaName', named);
    return saveChanges(ctx, AUTOMATION_EDITOR);
  },

  async groupBy(ctx: VerbContext, body?: { by?: string }): Promise<{ grouped: boolean }> {
    const { by } = need('groupBy', body, 'by');
    await searchList(ctx, recorded(ctx, 'runTag', 'run tag'));
    await press(ctx, target('ha-assist-chip', { textIncludes: 'Group by', within: 'ha-automation-picker' }), 'Open Group by');
    await press(ctx, target('ha-dropdown-item', { text: by as string }), `Group by ${by}`);
    return { grouped: await appears(ctx, target('ha-assist-chip', { textIncludes: `Group by ${by as string}`, within: 'ha-automation-picker' }), `Wait for grouping by ${by}`, 5_000) };
  },

  async underHeading(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ firstUnder: boolean; secondUnder: boolean }> {
    const { first, second } = need('underHeading', body, 'first', 'second');
    const tag = recorded(ctx, 'runTag', 'run tag');
    const category = recorded(ctx, 'categoryName', 'category');
    await appears(ctx, target('div.mdc-data-table__row.group-header-row', { text: category, within: 'ha-automation-picker' }), `Wait for the ${category} heading`, 10_000);
    const under = async (base: string) => {
      const name = `${base} ${tag}`;
      if (!(await appears(ctx, listRow(name), `Wait for ${name}`, 10_000))) return false;
      return rowUnderHeading(ctx, name, category);
    };
    return { firstUnder: await under(first as string), secondUnder: await under(second as string) };
  },

  // Filters pane: a label (check list) or a room (Areas). "clearFirst"
  // unticks this scenario's label before choosing the room.
  async filterBy(ctx: VerbContext, body?: { kind?: string; clearFirst?: string }): Promise<{ filtered: boolean }> {
    const { kind, clearFirst } = need('filterBy', body, 'kind', 'clearFirst');
    const openSection = async (pane: string, header: string) => {
      const head = target('div[slot="header"]', { text: header, within: pane });
      if (!(await appears(ctx, head, `Look for the ${header} filter`, 1_000))) {
        await press(ctx, target('ha-assist-chip', { within: 'ha-filter-pane-chip' }), 'Open the filters');
      }
      const item = target(pane === 'ha-filter-labels' ? 'ha-check-list-item' : 'ha-list-item-option', { within: pane });
      if (!(await appears(ctx, item, `Look for the ${header} choices`, 1_000))) await press(ctx, head, `Open ${header}`);
    };
    if (clearFirst === 'yes') {
      const label = recorded(ctx, 'labelName', 'label');
      await openSection('ha-filter-labels', 'Labels');
      await press(ctx, target('ha-check-list-item', { text: label, within: 'ha-filter-labels' }), `Clear the ${label} filter`);
    }
    if (kind === 'label') {
      const label = recorded(ctx, 'labelName', 'label');
      await goto(ctx, '/config/automation/dashboard', 'Open Automations');
      await waitFor(ctx, LIST_SEARCH, 'Wait for the automation list');
      await openSection('ha-filter-labels', 'Labels');
      await press(ctx, target('ha-check-list-item', { text: label, within: 'ha-filter-labels' }), `Filter by ${label}`);
    } else {
      const room = recorded(ctx, 'areaName', 'room');
      await openSection('ha-filter-floor-areas', 'Areas');
      await press(ctx, target('ha-list-item-option', { text: room, within: 'ha-filter-floor-areas' }), `Filter by ${room}`);
    }
    return { filtered: true };
  },

  async onlyOneShown(ctx: VerbContext, body?: { automation?: string }): Promise<{ onlyOneLeft: boolean; shown: boolean }> {
    const { automation } = need('onlyOneShown', body, 'automation');
    const name = `${automation as string} ${recorded(ctx, 'runTag', 'run tag')}`;
    const onlyOneLeft = await appears(ctx, target('input[placeholder="Search 1 automation"]', { within: 'ha-automation-picker' }), 'Wait for the filter to leave one automation', 10_000);
    return { onlyOneLeft, shown: await appears(ctx, listRow(name), `Look for ${name}`, 10_000) };
  },

  // --- Traces. ---

  async openLatestTrace(ctx: VerbContext): Promise<{ opened: boolean }> {
    const id = recorded(ctx, 'automationId', 'saved automation');
    await goto(ctx, `/config/automation/trace/${id}`, 'Open the automation traces');
    return { opened: await appears(ctx, target('hat-graph-node', { within: 'ha-automation-trace' }), 'Wait for the latest run', 10_000) };
  },

  // The run drawn as a graph (frontend#54795 drew nothing for a template
  // shorthand condition), with no "Unknown entity" anywhere on the page.
  async traceGraph(ctx: VerbContext): Promise<{ steps: number; unknownEntity: boolean }> {
    const { steps, unknownEntity } = await read<{ steps: number; unknownEntity: boolean }>(
      ctx,
      `(ha) => {
        const trace = ha.deepAll('ha-automation-trace')[0] ?? document;
        return {
          steps: ha.deepAll('hat-graph-node, hat-graph-branch', trace).filter((n) => (n.getAttribute('aria-label') || '') !== '').length,
          unknownEntity: ha.deepAll('*', trace).some((e) => e.children.length === 0 && ha.text(e).includes('Unknown entity')),
        };
      }`,
      'Read the trace graph',
    );
    return { steps, unknownEntity };
  },

  // The condition failed, the step after it never ran, and the condition's
  // details name the entity it looked at.
  async stoppedAtCondition(ctx: VerbContext, body?: { gate?: string }): Promise<{ conditionFailed: boolean; stepSkipped: boolean; namesTheGate: boolean; drawn: string }> {
    const { gate } = need('stoppedAtCondition', body, 'gate');
    const { id } = await entityNamed(ctx, gate as string);
    const { drawn, details } = await read<{ drawn: string[]; details: string }>(
      ctx,
      `(ha) => {
        const trace = ha.deepAll('ha-automation-trace')[0] ?? document;
        return {
          drawn: ha.deepAll('hat-graph-node, hat-graph-branch', trace).map((n) => n.getAttribute('aria-label') || '').filter(Boolean),
          details: ha.deepAll('pre', trace).filter(ha.visible).map(ha.text).join('\\n'),
        };
      }`,
      'Read the run',
    );
    return {
      conditionFailed: drawn.some((d) => d.startsWith('If template') && d.endsWith(', failed')),
      stepSkipped: drawn.some((d) => d.endsWith(', not executed') && !d.startsWith('Button pressed')),
      namesTheGate: details.includes(id),
      drawn: drawn.join(' | '),
    };
  },

  // A script that turns a device off, and an automation that runs it, both pasted
  // as YAML. The script is saved first so the automation can name it.
  async haveScriptAndCaller(ctx: VerbContext, body?: { script?: string; device?: string; automation?: string }): Promise<{ saved: boolean }> {
    const { script, device, automation } = need('haveScriptAndCaller', body, 'script', 'device', 'automation');
    const scriptName = unique(script as string);
    const { id: deviceId, domain } = await entityNamed(ctx, device as string);
    await verbs.createNewScript(ctx);
    await switchEditorToYaml(ctx, SCRIPT_EDITOR);
    await pasteYaml(ctx, [`alias: "${scriptName}"`, 'sequence:', `  - action: ${domain}.turn_off`, '    target:', `      entity_id: ${deviceId}`, 'mode: single'], 'Paste the script YAML');
    if (!(await verbs.saveScript(ctx)).saved) throw new Error('The script was not saved');
    const { path } = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Read the script address');
    const scriptId = path.split('/').pop() as string;
    ctx.state.set('scriptName', scriptName);
    ctx.state.set('scriptId', scriptId);
    const automationName = unique(automation as string);
    await verbs.createNew(ctx);
    await switchEditorToYaml(ctx, AUTOMATION_EDITOR);
    await pasteYaml(ctx, [`alias: "${automationName}"`, 'description: ""', 'triggers: []', 'conditions: []', 'actions:', `  - action: script.${scriptId}`, 'mode: single'], 'Paste the automation YAML');
    ctx.state.set('automationName', automationName);
    return { saved: (await verbs.saveKeepingName(ctx)).saved };
  },

  async followScriptStep(ctx: VerbContext): Promise<{ followed: boolean }> {
    const script = recorded(ctx, 'scriptName', 'script');
    const { path } = await read<{ path: string }>(ctx, '() => ({ path: location.pathname + location.search })', 'Note which run is showing');
    ctx.state.set('automationRun', path);
    const link = target('a', { text: `View trace of ${script}`, within: 'ha-automation-trace' });
    await waitFor(ctx, link, 'Wait for the link to the script run');
    const href = await read<{ href: string }>(ctx, `(ha) => { const a = ha.deepAll('a', ha.deepAll('ha-automation-trace')[0] ?? document).find((e) => ha.text(e) === ${JSON.stringify(`View trace of ${script}`)}); return { href: a ? a.getAttribute('href') || '' : '' }; }`, 'Read where the link leads');
    ctx.state.set('scriptRunLink', href.href);
    await press(ctx, link, 'Follow the step into the script');
    return { followed: await waitForPath(ctx, `/config/script/trace/${recorded(ctx, 'scriptId', 'script')}`, 'Wait for the script trace', 10_000) };
  },

  async scriptRunShown(ctx: VerbContext): Promise<{ sameRun: boolean; drawn: boolean; runId: string }> {
    const link = recorded(ctx, 'scriptRunLink', 'link to the script run');
    const { path } = await read<{ path: string }>(ctx, '() => ({ path: location.pathname + location.search })', 'Read which run is showing');
    const drawn = await appears(ctx, target('hat-graph-node', { within: 'ha-script-trace' }), 'Wait for the script run', 10_000);
    const runId = /run_id=([^&]+)/.exec(path)?.[1] ?? '';
    return { sameRun: runId !== '' && link.includes(runId) && path.startsWith('/config/script/trace/'), drawn, runId };
  },

  async backFromScriptTrace(ctx: VerbContext): Promise<{ pressed: boolean }> {
    await press(ctx, target('ha-icon-button-arrow-prev', { within: 'ha-script-trace' }), 'Press the back arrow');
    return { pressed: true };
  },

  async backOnAutomationRun(ctx: VerbContext): Promise<{ sameRun: boolean }> {
    const before = recorded(ctx, 'automationRun', 'automation run');
    const escaped = before.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return { sameRun: await waitForPath(ctx, `${escaped}$`, 'Wait for the automation run', 10_000) };
  },

  // --- Tags (in place, so it can follow a reload). ---

  async tagListed(ctx: VerbContext): Promise<{ listed: boolean }> {
    const tag = recorded(ctx, 'tagName', 'tag');
    return { listed: await appears(ctx, target('div.mdc-data-table__row', { textIncludes: tag, within: 'ha-config-tags' }), `Look for ${tag}`, 10_000) };
  },

  // --- Blueprints imported from a link (served by the fixture web server). ---

  // A link to a shared blueprint: the fixture behind `name`, at this run's
  // own address (see blueprintLink).
  async blueprintLinkFor(ctx: VerbContext, body?: { name?: string }): Promise<{ link: string }> {
    const { name } = need('blueprintLinkFor', body, 'name');
    return { link: blueprintLink(ctx, name as string) };
  },

  // Imports from the link the way a person pastes one: Blueprints > Import
  // blueprint, Preview, then Import (or Override, when this link was
  // imported before). `name` makes the link first; `version` asks the
  // server for the author's updated copy at the same link.
  async importBlueprint(ctx: VerbContext, body?: { name?: string; version?: string }): Promise<{ imported: boolean; overrode: boolean; previewed: string; named: boolean }> {
    if (body?.name) blueprintLink(ctx, body.name);
    const link = recorded(ctx, 'blueprintLink', 'blueprint link');
    const address = body?.version ? `${link}?version=${body.version}` : link;
    await goto(ctx, '/config/blueprint/dashboard', 'Open Blueprints');
    await press(ctx, target(SAVE_BUTTON, { within: 'ha-blueprint-overview' }), 'Press Import blueprint');
    const field = target('input', { within: 'ha-dialog-import-blueprint' });
    await waitFor(ctx, field, 'Wait for the import dialog');
    await type(ctx, field, address, 'Paste the blueprint link');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Preview', within: 'ha-dialog-import-blueprint' }), 'Press Preview');
    const confirm = target('ha-button[slot="primaryAction"]', { textIncludes: 'blueprint', within: 'ha-dialog-import-blueprint' });
    await waitFor(ctx, confirm, 'Wait for the preview', 20_000);
    const { previewed, overrides } = await read<{ previewed: string; overrides: boolean }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('ha-dialog-import-blueprint')[0] ?? document;
        const button = ha.deepAll('ha-button[slot="primaryAction"]', dialog).find(ha.visible);
        // the dialog's own text lives in shadow roots: join its visible leaves
        const leaves = ha.deepAll('*', dialog).filter((e) => e.children.length === 0 && ha.visible(e)).map(ha.text).filter(Boolean);
        return { previewed: leaves.join('\\n'), overrides: !!button && ha.text(button) === 'Override blueprint' };
      }`,
      'Read the preview',
    );
    await press(ctx, confirm, overrides ? 'Press Override blueprint' : 'Press Import blueprint');
    const imported = await appears(ctx, blueprintRow(ctx), 'Wait for the blueprint in the list', 20_000);
    const name = recorded(ctx, 'blueprintName', 'blueprint name');
    return { imported, overrode: overrides, previewed: previewed.slice(0, 200), named: previewed.includes(name) };
  },

  async blueprintListed(ctx: VerbContext, body?: { name?: string }): Promise<{ listed: boolean; named: boolean }> {
    const { name } = need('blueprintListed', body, 'name');
    await goto(ctx, '/config/blueprint/dashboard', 'Open Blueprints');
    const listed = await appears(ctx, blueprintRow(ctx), 'Look for the blueprint', 10_000);
    const named = listed && (await appears(ctx, target('div.mdc-data-table__row', { textIncludes: blueprintFile(ctx), text: name as string, within: 'ha-blueprint-overview' }), 'Check its name', 1_000));
    return { listed, named };
  },

  // The blueprint's row menu > Create automation, then the entity it asks
  // for first, by the name the owner sees.
  async createFromImported(ctx: VerbContext, body?: { device?: string }): Promise<{ editing: boolean; chosen: boolean }> {
    const { device } = need('createFromImported', body, 'device');
    await blueprintMenu(ctx, 'Create automation');
    const editing = await appears(ctx, target('ha-settings-row', { within: BLUEPRINT_FORM }), 'Wait for the blueprint form', 10_000);
    const { domain } = await entityNamed(ctx, device as string);
    await press(ctx, target('ha-combo-box-item', { textIncludes: 'Select an entity', within: BLUEPRINT_FORM }), 'Open the entity picker');
    // The picker's kind line is the entity's domain, as a word ("Cover").
    await pickEntity(ctx, device as string, domain.charAt(0).toUpperCase() + domain.slice(1));
    const chosen = await appears(ctx, target('ha-combo-box-item', { textIncludes: device as string, within: BLUEPRINT_FORM }), `Wait for ${device} to be chosen`, 5_000);
    return { editing, chosen };
  },

  async blueprintAsks(ctx: VerbContext, body?: { question?: string }): Promise<{ asked: boolean; questions: string }> {
    const { question } = need('blueprintAsks', body, 'question');
    const questions = await blueprintQuestions(ctx);
    return { asked: questions.includes(question as string), questions: questions.join(' | ') };
  },

  async answerYesNo(ctx: VerbContext, body?: { question?: string; answer?: string }): Promise<{ answered: boolean }> {
    const { question, answer } = need('answerYesNo', body, 'question', 'answer');
    await blueprintFormSettled(ctx);
    const row = await rowWhere(ctx, 'ha-settings-row', question as string, null, BLUEPRINT_FORM);
    const wanted = answer === 'yes';
    // The switch flips after the press settles, so poll for it. The row is
    // found again by its heading: answering yes adds the rows that depend on
    // it, which moves this row's position among its siblings.
    const reads = (timeoutMs: number) =>
      until<{ on: boolean }>(
        ctx,
        `(ha) => {
          const form = ha.deepAll('${BLUEPRINT_FORM}')[0] ?? document;
          const row = ha.deepAll('ha-settings-row', form).find((r) => ha.deepAll('span[slot="heading"]', r).some((h) => ha.text(h) === ${JSON.stringify(question)}));
          const sw = row ? ha.deepAll('ha-switch', row)[0] : null;
          const on = !!sw && sw.checked === true;
          return { done: !!sw && on === ${wanted}, on };
        }`,
        `Read the answer to "${question}"`,
        timeoutMs,
      );
    if ((await reads(500)).satisfied) return { answered: true };
    await press(ctx, target('ha-switch', { within: row }), `Answer ${answer} to "${question}"`);
    return { answered: (await reads(5_000)).satisfied };
  },

  async answerText(ctx: VerbContext, body?: { question?: string; answer?: string }): Promise<{ answered: boolean }> {
    const { question, answer } = need('answerText', body, 'question', 'answer');
    await blueprintFormSettled(ctx);
    const row = await rowWhere(ctx, 'ha-settings-row', question as string, null, BLUEPRINT_FORM);
    await type(ctx, target('input', { within: row }), answer as string, `Answer "${answer}" to "${question}"`);
    return { answered: true };
  },

  // Saving is refused while a question that is shown has no answer: Home
  // Assistant names the missing input and the change stays unsaved.
  async saveWaitsForAnswer(ctx: VerbContext, body?: { question?: string }): Promise<{ asked: boolean; refused: boolean; stillUnsaved: boolean }> {
    const { question } = need('saveWaitsForAnswer', body, 'question');
    const asked = (await blueprintQuestions(ctx)).includes(question as string);
    await press(ctx, target(SAVE_BUTTON, { within: AUTOMATION_EDITOR }), 'Press Save');
    const refused = await appears(ctx, target('ha-alert', { textIncludes: 'Missing input', within: AUTOMATION_EDITOR }), 'Wait for Home Assistant to name the missing answer', 10_000);
    const stillUnsaved = await appears(ctx, target(`${SAVE_BUTTON}.dirty`, { within: AUTOMATION_EDITOR }), 'Check the change is still unsaved', 2_000);
    return { asked, refused, stillUnsaved };
  },

  // Reopens the saved automation and reads the answer a question shows.
  async blueprintAnswerKept(ctx: VerbContext, body?: { question?: string; answer?: string }): Promise<{ answerKept: boolean; shown: string }> {
    const { question, answer } = need('blueprintAnswerKept', body, 'question', 'answer');
    await reopenAutomation(ctx);
    await waitFor(ctx, target('ha-settings-row', { within: BLUEPRINT_FORM }), 'Wait for the blueprint form');
    const row = await rowWhere(ctx, 'ha-settings-row', question as string, null, BLUEPRINT_FORM);
    const { shown } = await read<{ shown: string }>(
      ctx,
      `(ha) => {
        const row = ha.deepAll(${JSON.stringify(row)}, ha.deepAll('${BLUEPRINT_FORM}')[0] ?? document)[0];
        const input = row ? ha.deepAll('input', row).find(ha.visible) : null;
        return { shown: input ? String(input.value) : '' };
      }`,
      `Read the answer to "${question}"`,
    );
    return { answerKept: shown === answer, shown };
  },

  // An automation made from the imported blueprint and saved. A new one is
  // named after the blueprint; `name` renames it with a per-run tag.
  async automationFromImported(ctx: VerbContext, body?: { device?: string; name?: string }): Promise<{ editing: boolean; saved: boolean; renamed: boolean | null }> {
    const { device } = need('automationFromImported', body, 'device');
    const { editing } = await verbs.createFromImported(ctx, { device: device as string });
    const { saved } = await verbs.saveKeepingName(ctx);
    if (!body?.name) return { editing, saved, renamed: null };
    const named = unique(body.name);
    await editorMenu(ctx, AUTOMATION_EDITOR, 'rename', 'Choose Rename');
    const field = target('input', { within: SAVE_DIALOG });
    await waitFor(ctx, field, 'Wait for the rename dialog');
    await type(ctx, field, named, 'Type the name');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: SAVE_DIALOG }), 'Press Rename');
    const { saved: renamed } = await saveChanges(ctx, AUTOMATION_EDITOR);
    ctx.state.set('automationName', named);
    return { editing, saved, renamed };
  },

  async automationAsks(ctx: VerbContext, body?: { question?: string }): Promise<{ asked: boolean; questions: string }> {
    const { question } = need('automationAsks', body, 'question');
    await reopenAutomation(ctx);
    await waitFor(ctx, target('ha-settings-row', { within: BLUEPRINT_FORM }), 'Wait for the blueprint form');
    const questions = await blueprintQuestions(ctx);
    return { asked: questions.includes(question as string), questions: questions.join(' | ') };
  },

  async deleteBlueprint(ctx: VerbContext): Promise<{ chosen: boolean }> {
    await blueprintMenu(ctx, 'Delete blueprint');
    return { chosen: true };
  },

  // Home Assistant refuses to delete a blueprint in use and lists what uses it.
  async toldStillInUse(ctx: VerbContext, body?: { name?: string }): Promise<{ refused: boolean; namesTheAutomation: boolean }> {
    const { name } = need('toldStillInUse', body, 'name');
    const automation = recorded(ctx, 'automationName', 'automation name');
    if (!automation.startsWith(name as string)) throw new Error(`This scenario made "${automation}", not "${name}"`);
    const refused = await appears(ctx, target('*', { textIncludes: 'in use and cannot be deleted', within: PROMPT }), 'Wait for Home Assistant to say the blueprint is in use', 10_000);
    const namesTheAutomation = await appears(ctx, target('li', { textIncludes: automation, within: PROMPT }), 'Look for the automation that uses it', 2_000);
    return { refused, namesTheAutomation };
  },

  // --- Targets: a floor, minus what is in one of its rooms. ---

  // Two demo devices in two rooms of one floor, all made for this run (the
  // Areas steps' own verbs name them with a per-run tag), and both docked.
  // The rooms the devices were in before are kept for "back in the rooms
  // they were in" (more-info's restore step reads roomBefore:<device>).
  async devicesOnFloor(ctx: VerbContext, body?: { first?: string; firstRoom?: string; second?: string; secondRoom?: string; floor?: string }): Promise<{ ready: boolean; docked: boolean }> {
    const { first, firstRoom, second, secondRoom, floor } = need('devicesOnFloor', body, 'first', 'firstRoom', 'second', 'secondRoom', 'floor');
    for (const device of [first, second] as string[]) {
      const { room } = await read<{ room: string }>(
        ctx,
        `() => {
          const hass = document.querySelector('home-assistant').hass;
          const state = Object.values(hass.states).find((s) => s.attributes.friendly_name === ${JSON.stringify(device)});
          const entry = state && hass.entities[state.entity_id];
          const dev = entry && entry.device_id ? hass.devices[entry.device_id] : null;
          const areaId = (entry && entry.area_id) || (dev && dev.area_id) || null;
          return { room: areaId && hass.areas[areaId] ? hass.areas[areaId].name : '' };
        }`,
        `Note the room of ${device}`,
      );
      if (ctx.state.get(`roomBefore:${device}`) === undefined) ctx.state.set(`roomBefore:${device}`, room);
    }
    let ready = (await areaVerbs.createFloor(ctx, { name: floor as string })).created;
    ready = (await areaVerbs.createAreaOnFloor(ctx, { name: firstRoom as string, floor: floor as string })).created && ready;
    ready = (await areaVerbs.createAreaOnFloor(ctx, { name: secondRoom as string, floor: floor as string })).created && ready;
    ready = (await areaVerbs.putDevice(ctx, { device: first as string, area: firstRoom as string })).moved && ready;
    ready = (await areaVerbs.putDevice(ctx, { device: second as string, area: secondRoom as string })).moved && ready;
    const docked = (await setDevice(ctx, first as string, 'docked')) && (await setDevice(ctx, second as string, 'docked'));
    return { ready, docked };
  },

  // The action aims at the whole floor, then leaves out what is in one room.
  async aimAtFloorExcept(ctx: VerbContext, body?: { search?: string; choice?: string; floor?: string; room?: string }): Promise<{ aimed: boolean }> {
    const { search, choice, floor, room } = need('aimAtFloorExcept', body, 'search', 'choice', 'floor', 'room');
    const floorName = placeName(ctx, 'floor', floor as string);
    const roomName = placeName(ctx, 'area', room as string);
    await addStep(ctx, AUTOMATION_EDITOR, 'action', search as string, choice as string);
    await press(ctx, target('ha-button', { text: 'Add target', within: SIDEBAR }), 'Press Add target');
    await pickOption(ctx, floorName, null, `Pick the floor ${floorName}`);
    await waitFor(ctx, target('ha-list-item-button', { textIncludes: floorName, within: SIDEBAR }), 'Wait for the floor as the target');
    await press(ctx, target('ha-button', { text: 'Exclude target', within: SIDEBAR }), 'Press Exclude target');
    // The exclude list offers the floor's rooms as well as what is in them.
    await pickOption(ctx, roomName, null, `Leave out ${roomName}`);
    const aimed = await appears(ctx, target('*', { textIncludes: 'excluded', within: SIDEBAR }), 'Wait for the exclusion', 10_000);
    return { aimed };
  },

  // The step's target chip counts what it will act on ("Ground floor (1)"),
  // and the sidebar counts what is left out ("1 excluded").
  async targetCounts(ctx: VerbContext, body?: { floor?: string; count?: string; left_out?: string }): Promise<{ affected: number | null; excluded: number | null; countShown: boolean; leftOutShown: boolean }> {
    const { floor, count: wantedCount, left_out: wantedLeftOut } = need('targetCounts', body, 'floor', 'count', 'left_out');
    const floorName = placeName(ctx, 'floor', floor as string);
    const { chip, leftOutText } = await read<{ chip: string; leftOutText: string }>(
      ctx,
      `(ha) => {
        const chip = ha.deepAll('button.target', ha.deepAll('ha-automation-action-row')[0] ?? document).map(ha.text).find((t) => t.startsWith(${JSON.stringify(floorName)})) || '';
        const ex = ha.deepAll('*', ha.deepAll('${SIDEBAR}')[0] ?? document).filter((e) => ha.visible(e) && e.children.length === 0).map(ha.text).find((t) => /^\\d+ excluded$/.test(t)) || '';
        return { chip, leftOutText: ex };
      }`,
      'Read what the step will act on',
    );
    const count = /\((\d+)\)\s*$/.exec(chip);
    const left = /^(\d+) excluded$/.exec(leftOutText);
    const affected = count ? Number(count[1]) : null;
    const excluded = left ? Number(left[1]) : null;
    return { affected, excluded, countShown: affected === Number(wantedCount), leftOutShown: excluded === Number(wantedLeftOut) };
  },

  // --- Someone without admin rights. ---

  // Open one automation's editor at its address, as a bookmark would, and
  // record how Home Assistant answered for "kept out of Automations".
  async tryOpenAutomation(ctx: VerbContext, body?: { id?: string; name?: string }) {
    const { id, name } = need('tryOpenAutomation', body, 'id', 'name');
    return attemptToOpen(ctx, 'Automations', { path: `/config/automation/edit/${id as string}`, landmark: AUTOMATION_EDITOR, label: `the automation "${name as string}"` });
  },

  // --- Tags. ---

  async createTag(ctx: VerbContext, body?: { name?: string }): Promise<{ listed: boolean }> {
    const { name } = need('createTag', body, 'name');
    const named = unique(name as string);
    await goto(ctx, '/config/tags', 'Open Tags');
    await press(ctx, target(SAVE_BUTTON, { text: 'Add tag', within: 'ha-config-tags' }), 'Press Add tag');
    const nameField = target('input', { within: 'dialog-tag-detail' });
    await waitFor(ctx, nameField, 'Wait for the new tag dialog');
    await type(ctx, nameField, named, 'Name the tag');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-tag-detail' }), 'Press Create');
    const listed = await appears(ctx, target('div.mdc-data-table__row', { textIncludes: named, within: 'ha-config-tags' }), 'Wait for the tag in the list', 10_000);
    ctx.state.set('tagName', named);
    return { listed };
  },

  // The tag's row menu offers "Create automation": an automation named after
  // the tag, already set to start when the tag is scanned.
  async automationForTag(ctx: VerbContext): Promise<{ startsOnScan: boolean }> {
    const tag = recorded(ctx, 'tagName', 'tag');
    await goto(ctx, '/config/tags', 'Open Tags');
    await waitFor(ctx, target('div.mdc-data-table__row', { textIncludes: tag, within: 'ha-config-tags' }), 'Wait for the tag list');
    const row = await rowFor(ctx, 'div.mdc-data-table__row', tag);
    await press(ctx, target('ha-icon-overflow-menu', { within: row }), "Open the tag's menu");
    await press(ctx, target('ha-dropdown-item', { text: 'Create automation' }), 'Choose Create automation');
    await waitForPath(ctx, '/config/automation/edit/new$', 'Wait for the new automation', 10_000);
    // HA names it "Tag <name> is scanned" (ui.panel.config.tag.automation_title).
    ctx.state.set('automationName', `Tag ${tag} is scanned`);
    const startsOnScan = await appears(ctx, target('h3[slot="header"]', { text: `When scanning tag ${tag}`, within: AUTOMATION_EDITOR }), 'Wait for the tag trigger', 10_000);
    return { startsOnScan };
  },

  // A container has no phone to scan with. A scan from the companion app
  // reaches automations as a "tag_scanned" event carrying the tag's id, so
  // this reads the id from the tag's own dialog and fires that event from
  // Developer tools > Events.
  async scanTag(ctx: VerbContext): Promise<{ fired: boolean }> {
    const tag = recorded(ctx, 'tagName', 'tag');
    await goto(ctx, '/config/tags', 'Open Tags');
    const row = target('div.mdc-data-table__row', { textIncludes: tag, within: 'ha-config-tags' });
    await waitFor(ctx, row, 'Wait for the tag list');
    await press(ctx, row, 'Open the tag');
    await waitFor(ctx, target('span', { text: 'Tag ID:', within: 'dialog-tag-detail' }), 'Wait for the tag details');
    const { id } = await read<{ id: string }>(
      ctx,
      `(ha) => {
        const label = ha.deepAll('span', ha.deepAll('dialog-tag-detail')[0] ?? document).find((el) => ha.text(el) === 'Tag ID:');
        return { id: label?.nextElementSibling ? ha.text(label.nextElementSibling) : '' };
      }`,
      'Read the tag id',
    );
    if (!id) throw new Error(`The ${tag} dialog shows no tag id`);
    await goto(ctx, '/developer-tools/event', 'Open Developer tools > Events');
    // The event type field is the page's only required input.
    const eventType = target('input[required]', { within: 'tools-event' });
    await waitFor(ctx, eventType, 'Wait for the event form');
    await type(ctx, eventType, 'tag_scanned', 'Type the event');
    await paste(ctx, target('.cm-content', { within: 'tools-event' }), `tag_id: ${id}\n`, 'Paste the tag id as event data');
    await press(ctx, target('ha-button', { text: 'Fire event', within: 'tools-event' }), 'Press Fire event');
    // HA confirms with a toast: "Event tag_scanned successfully fired!".
    const fired = await appears(ctx, target('span', { textIncludes: 'tag_scanned', within: 'ha-toast' }), 'Wait for HA to confirm the event', 5_000);
    return { fired };
  },

  // --- The devices an automation acts on, through their own dialogs. ---

  async setCover(ctx: VerbContext, body?: { cover?: string; open?: string }): Promise<{ done: boolean }> {
    const { cover, open } = need('setCover', body, 'cover', 'open');
    return { done: await setDevice(ctx, cover as string, open === 'yes' ? 'open' : 'closed') };
  },

  async coverState(ctx: VerbContext, body?: { cover?: string }): Promise<{ shown: string }> {
    const { cover } = need('coverState', body, 'cover');
    const id = await entityIdFor(ctx, cover as string, 'cover');
    await openEntity(ctx, id, STATE_LINE(), `Open ${cover}`);
    return { shown: await stateShown(ctx) };
  },

  // Lights, sirens and switches alike: "turned off" means the device is off.
  async setLight(ctx: VerbContext, body?: { light?: string; on?: string }): Promise<{ done: boolean }> {
    const { light, on } = need('setLight', body, 'light', 'on');
    return { done: await setDevice(ctx, light as string, on === 'yes' ? 'on' : 'off') };
  },

  async setSwitch(ctx: VerbContext, body?: { switch?: string; on?: string }): Promise<{ done: boolean }> {
    const { switch: name, on } = need('setSwitch', body, 'switch', 'on');
    return { done: await setDevice(ctx, name as string, on === 'yes' ? 'on' : 'off') };
  },

  async pressButton(ctx: VerbContext, body?: { button?: string }): Promise<{ pressed: boolean }> {
    const { button } = need('pressButton', body, 'button');
    const id = await entityIdFor(ctx, button as string, 'button');
    const pressControl = target('ha-control-button', { text: 'Press', within: MORE_INFO });
    await openEntity(ctx, id, pressControl, `Open the ${button} button`);
    await press(ctx, pressControl, `Press ${button}`);
    return { pressed: true };
  },

  // What the light's own dialog shows: "Off", or its brightness when on.
  async lightState(ctx: VerbContext, body?: { light?: string }): Promise<{ on: boolean; shown: string }> {
    const { light } = need('lightState', body, 'light');
    const id = await entityIdFor(ctx, light as string, 'light');
    await openEntity(ctx, id, STATE_LINE(), `Open ${light}`);
    const shown = await stateShown(ctx);
    return { on: shown !== '' && shown !== 'Off', shown };
  },
};

export const verbsMeta = {
  createNew: { title: 'Create a new automation' },
  switchToYaml: { title: 'Switch the editor to YAML' },
  switchToVisual: { title: 'Switch the editor back to visual' },
  pasteNamed: { title: 'Paste a named automation' },
  pasteFailingThenLightOff: { title: 'Paste an automation whose first step fails' },
  saveKeepingName: { title: 'Save, keeping the pasted name' },
  listed: { title: 'Find the automation in the list' },
  addTrigger: { title: 'Add a trigger' },
  addCondition: { title: 'Add a condition' },
  addAction: { title: 'Add an action' },
  saveAs: { title: 'Save the automation under a name' },
  open: { title: 'Open the automation' },
  save: { title: 'Save the changes' },
  rename: { title: 'Rename the automation' },
  renamedListed: { title: 'Check the list for the new and old names' },
  remove: { title: 'Delete the automation' },
  goneFromList: { title: 'Check the automation left the list' },
  duplicate: { title: 'Duplicate the automation' },
  bothListed: { title: 'Find the original and the copy in the list' },
  fileUnderNewCategory: { title: 'File the automation under a new category' },
  filterByCategory: { title: 'Filter the list by category' },
  underCategory: { title: "Check the automation is under the category's heading" },
  setEnabled: { title: 'Enable or disable the automation' },
  lastTriggered: { title: 'Read when the automation last ran' },
  run: { title: 'Run the automation' },
  lastRun: { title: "Read the automation's last run" },
  continueOnError: { title: 'Let a step continue on error' },
  addNote: { title: 'Add a note to a step' },
  noteOn: { title: "Read a step's note" },
  conditionStatus: { title: 'Read whether the condition passes' },
  switchFromCondition: { title: 'Flip the switch the condition names' },
  createFromBlueprint: { title: 'Create an automation from a blueprint' },
  blueprintEntity: { title: 'Choose a blueprint entity input' },
  blueprintTarget: { title: 'Choose a blueprint target input' },
  takeControl: { title: 'Take control of the blueprint automation' },
  ownSteps: { title: "Read the automation's steps" },
  createScene: { title: 'Create a scene from current states' },
  activateScene: { title: 'Activate the scene' },
  createNewScript: { title: 'Create a new script' },
  pasteMessageScript: { title: 'Paste a script that asks for a message' },
  saveScript: { title: 'Save the script' },
  runScriptWith: { title: 'Run the script with a message' },
  displayShows: { title: 'Read the text display' },
  tryOpenAutomation: { title: "Try to open an automation's editor" },
  createTag: { title: 'Add a tag' },
  automationForTag: { title: 'Create an automation from the tag' },
  scanTag: { title: 'Scan the tag' },
  pasteAutomation: { title: 'Paste an automation described in the step' },
  addPlainTrigger: { title: 'Add a trigger that needs no target' },
  addBelowTrigger: { title: 'Add a "drops below" trigger on a sensor' },
  belowShown: { title: 'Read the threshold after reopening' },
  reportSensorValue: { title: 'Set a sensor reading in Tools' },
  ranStartedBy: { title: 'Find a run started by a device' },
  tickOptional: { title: "Tick a step's optional setting" },
  canSaveNow: { title: 'Check Save shows unsaved changes' },
  openTriggeredBy: { title: 'Open the "Triggered by" condition' },
  startsOffered: { title: 'Read the starts the condition offers' },
  retarget: { title: 'Change what a step acts on' },
  changeAndLeave: { title: 'Change the automation and press back' },
  askedToSave: { title: 'Check Home Assistant asks to save' },
  copyStartsAt: { title: "Change the copy's start time" },
  startsWith: { title: 'Read when an automation starts' },
  copyYaml: { title: "Copy the automation's YAML" },
  pasteCopied: { title: 'Paste the copied YAML' },
  pastedPlaces: { title: 'Read where the pasted parts landed' },
  variableKept: { title: 'Check the variable is in the YAML' },
  moveYamlLine: { title: 'Move one YAML line' },
  addStepAgain: { title: 'Add a step after taking control' },
  addedStepKept: { title: 'Check the added step is still there' },
  setEnabledInList: { title: 'Switch an automation in the list' },
  onOffInList: { title: "Read the automation's switch in the list" },
  runFromList: { title: 'Run an automation from the list' },
  justRanInList: { title: 'Check the list says it just ran' },
  haveSeveral: { title: 'Create several automations' },
  categorizeTwo: { title: 'File two automations under a category' },
  labelOrRoom: { title: 'Give an automation a label or a room' },
  groupBy: { title: 'Group the automation list' },
  underHeading: { title: 'Check automations are under a heading' },
  filterBy: { title: 'Filter the automation list' },
  onlyOneShown: { title: 'Check the filter leaves one automation' },
  openLatestTrace: { title: 'Open the latest trace' },
  traceGraph: { title: 'Read the trace graph' },
  stoppedAtCondition: { title: 'Check the run stopped at its condition' },
  haveScriptAndCaller: { title: 'Create a script and an automation that runs it' },
  followScriptStep: { title: 'Follow the trace into the script' },
  scriptRunShown: { title: "Check the script's run is shown" },
  backFromScriptTrace: { title: "Go back from the script's trace" },
  backOnAutomationRun: { title: "Check the automation's run is back" },
  tagListed: { title: 'Check the tag is listed' },
  importBlueprint: { title: "Import a blueprint from its link" },
  blueprintLinkFor: { title: "Note the link to a shared blueprint" },
  blueprintListed: { title: "Find the blueprint in the list" },
  createFromImported: { title: "Create an automation from the imported blueprint" },
  blueprintAsks: { title: "Read the questions the blueprint asks" },
  answerYesNo: { title: "Answer a blueprint's yes/no question" },
  answerText: { title: "Answer a blueprint's question" },
  saveWaitsForAnswer: { title: "Check saving waits for an answer" },
  blueprintAnswerKept: { title: "Read the answer after reopening" },
  automationFromImported: { title: "Save an automation made from the blueprint" },
  automationAsks: { title: "Read the automation's blueprint questions" },
  deleteBlueprint: { title: "Delete the blueprint" },
  toldStillInUse: { title: "Check Home Assistant says it is in use" },
  devicesOnFloor: { title: "Put two devices in rooms on a floor" },
  aimAtFloorExcept: { title: "Aim a step at a floor, leaving a room out" },
  targetCounts: { title: "Read how many things the step acts on" },
  restoreSensorValue: { title: 'Put a sensor back to its earlier reading' },
  setCover: { title: 'Open or close a cover' },
  coverState: { title: 'Read what a cover shows' },
  setLight: { title: 'Turn a light on or off' },
  setSwitch: { title: 'Switch a switch on or off' },
  pressButton: { title: 'Press a button' },
  lightState: { title: 'Read what a light shows' },
};
