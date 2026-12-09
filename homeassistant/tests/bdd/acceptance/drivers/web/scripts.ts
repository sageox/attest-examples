import { randomBytes } from 'node:crypto';

import type { JsonObject, VerbContext } from '@sageox/attest';

import type { HaTarget, HaUiAction } from '../../../executors/ha-ui.js';
import { attemptToOpen, goto, observe, paste, press, read, target, type, until, waitFor, waitForPath } from './home.js';

// Settings > Automations & scenes > Scripts: the script list, the script
// editor (visual and YAML), a script's own dialog for running it, and its
// traces. Also the plumbing scenes.ts and helpers.ts share (they import it
// from here: a helper-only module would not be bundled into the session VM).

// --- Shared plumbing ---------------------------------------------------------

// HA's own small prompt and confirmation dialogs (confirm delete, rename).
export const PROMPT = 'dialog-box';
export const MORE_INFO = 'ha-more-info-dialog';
// The dialog that names a script or automation (rename, and save of a new one).
export const NAME_DIALOG = 'ha-dialog-automation-save';
// The editor's own menu (top right), slotted into the page toolbar; each step
// row has a menu of its own.
export const EDITOR_MENU = 'ha-dropdown[slot="toolbar-icon"] > ha-icon-button[aria-haspopup="menu"]';
// The Save button floats over every editor; it carries the "dirty" class
// while there are unsaved changes.
export const SAVE_BUTTON = 'ha-button[slot="fab"]';
// Where "Add action" lands: one searchable list of choices.
export const ADD_DIALOG = 'add-automation-element-dialog';
// The panel beside the editor that edits whichever step is selected.
export const SIDEBAR = 'ha-automation-sidebar';

// How long a name may take to show up after a list search before it counts
// as not listed. Filtering a list of a few dozen rows finishes well inside
// this; a longer bound only slows the "is gone" checks, which wait it out.
export const ABSENT_AFTER_MS = 3_000;

/**
 * A short random tag keeps names unique per run: the `ready` instance outlives
 * one scenario and is shared by concurrent ones, so a leftover with the same
 * name would let a list check pass without this run having made anything.
 */
export function unique(name: string): string {
  return `${name} ${randomBytes(2).toString('hex')}`;
}

/** Keep this run's tag on a new name, so a rename stays as unique as the original. */
export function sameTag(named: string, base: string): string {
  return `${base} ${named.split(' ').pop()}`;
}

export function need<T extends Record<string, unknown>>(verb: string, body: T | undefined, ...keys: (keyof T & string)[]): T {
  for (const key of keys) {
    if (body?.[key] === undefined || body[key] === '') throw new Error(`${verb} needs ${keys.join(', ')}`);
  }
  return body as T;
}

/**
 * What this scenario made, by the name the feature calls it ("Goodnight") and
 * kind ("script", "scene", "helper"): the unique name HA shows and its id.
 */
export interface Made extends JsonObject {
  name: string;
  id: string | null;
  previous: string | null;
}

export function remember(ctx: VerbContext, kind: string, base: string, made: Made): void {
  const all = (ctx.state.get(`made:${kind}`) ?? {}) as Record<string, Made>;
  ctx.state.set(`made:${kind}`, { ...all, [base]: made });
}

export function made(ctx: VerbContext, kind: string, base: string): Made {
  const all = (ctx.state.get(`made:${kind}`) ?? {}) as Record<string, Made>;
  const found = all[base];
  if (!found) throw new Error(`No ${kind} "${base}" was made in this scenario: an earlier step must create it`);
  return found;
}

/**
 * Wait for a target without failing the verb: returns whether it showed up,
 * so a verification can report what the screen showed instead of throwing.
 */
export async function appears(ctx: VerbContext, control: HaTarget, label: string, timeoutMs: number): Promise<boolean> {
  const action: HaUiAction = { executor: 'ha-ui', kind: 'wait', payload: { target: control, timeoutMs, label } };
  const outcome = await ctx.dispatch(action);
  if (outcome.status === 'completed') return true;
  // Only "never showed up" is an answer; anything else (a crashed page, a
  // lost browser) must not pass for "not there".
  if (outcome.diagnostics?.some((diagnostic) => diagnostic.code === 'ha-ui.missing')) return false;
  throw new Error(`${label}: wait ${outcome.status} (${outcome.diagnostics?.[0]?.message ?? 'no detail'})`);
}

export async function editorMenu(ctx: VerbContext, editor: string, item: string, label: string) {
  await press(ctx, target(EDITOR_MENU, { within: editor }), 'Open the editor menu');
  await press(ctx, target(`ha-dropdown-item[value="${item}"]`), label);
}

/** Paste YAML over the open YAML editor, replacing its content. */
export async function pasteYaml(ctx: VerbContext, lines: string[], label: string, within = 'ha-code-editor') {
  await paste(ctx, target('.cm-content', { within }), [...lines, ''].join('\n'), label);
}

/** The text a YAML editor holds now, line by line (CodeMirror draws one .cm-line per line). */
export async function yamlShown(ctx: VerbContext, within = 'ha-code-editor'): Promise<string[]> {
  const { lines } = await read<{ lines: string[] }>(
    ctx,
    `(ha) => {
      // The editor's whole text: CodeMirror only draws the lines in view, so
      // a long document is never all on screen at once.
      const host = ha.deepAll(${JSON.stringify(within)}).find(ha.visible);
      const editor = host && host.tagName === 'HA-CODE-EDITOR' ? host : host ? ha.deepAll('ha-code-editor', host)[0] : null;
      return { lines: editor && typeof editor.value === 'string' ? editor.value.split('\\n') : [] };
    }`,
    'Read the YAML',
  );
  return lines;
}

/**
 * The entity id behind a name the owner sees, read from the frontend's state
 * (never an assertion by itself). Exactly one entity of that kind must carry it.
 */
export async function entityIdFor(ctx: VerbContext, name: string, domain: string): Promise<string> {
  // Right after a page load the frontend is connected before it has its
  // first copy of the states, so wait for them rather than read nothing.
  const found = await until<{ ids: string[] }>(
    ctx,
    `() => {
      const states = document.querySelector('home-assistant')?.hass?.states;
      if (!states) return { done: false, ids: [] };
      return { done: true, ids: Object.values(states)
        .filter((s) => s.entity_id.startsWith(${JSON.stringify(`${domain}.`)}) && s.attributes.friendly_name === ${JSON.stringify(name)})
        .map((s) => s.entity_id) };
    }`,
    `Find the ${domain} named ${name}`,
    10_000,
  );
  if (!found.satisfied) throw new Error(`Home Assistant never loaded its states, so the ${domain} "${name}" could not be looked up`);
  const ids = found.data?.ids ?? [];
  if (ids.length !== 1) throw new Error(`Expected one ${domain} named "${name}", found ${ids.length}`);
  return ids[0];
}

/** Open an entity's dialog through its shareable link (?more-info-entity-id=). */
export async function openEntity(ctx: VerbContext, entityId: string, ready: HaTarget, label: string) {
  await goto(ctx, `/home?more-info-entity-id=${encodeURIComponent(entityId)}`, label);
  await waitFor(ctx, ready, `${label}: wait for its controls`);
}

/**
 * Settings > Tools > Actions, in YAML mode: perform one action the way an
 * administrator does to put a device in an exact state (a light at 20%), which
 * a click on a slider cannot do precisely. Proof is read back by the caller.
 */
export async function performAction(ctx: VerbContext, lines: string[], label: string) {
  await goto(ctx, '/config/tools/action', 'Open Settings > Tools > Actions');
  const yamlMode = target('ha-button', { text: 'YAML mode', within: 'tools-action' });
  await waitFor(ctx, yamlMode, 'Wait for the Actions tool');
  await press(ctx, yamlMode, 'Switch to YAML mode');
  await waitFor(ctx, target('.cm-content', { within: 'tools-action' }), 'Wait for the YAML editor');
  await pasteYaml(ctx, lines, label, 'tools-action');
  await press(ctx, target('ha-progress-button', { text: 'Perform action', within: 'tools-action' }), 'Press Perform action');
}

/** A light's state over REST: its on/off state and brightness in percent. */
async function lightReads(ctx: VerbContext, entityId: string, want: { on: boolean; percent: number | null }) {
  const seen = await observe<{ state: string | null; percent: number | null }>(
    ctx,
    '/api/states',
    `(states) => {
      const light = states.find((s) => s.entity_id === ${JSON.stringify(entityId)});
      if (!light) return { done: false, state: null, percent: null };
      const percent = typeof light.attributes.brightness === 'number' ? Math.round(light.attributes.brightness / 2.55) : null;
      const want = ${JSON.stringify(want)};
      const done = want.on ? light.state === 'on' && (want.percent === null || Math.abs(percent - want.percent) <= 1) : light.state === 'off';
      return { done, state: light.state, percent };
    }`,
    `Read ${entityId}`,
  );
  return { matches: seen.satisfied, state: seen.data?.state ?? null, percent: seen.data?.percent ?? null };
}

/** Put a light in an exact state through the Actions tool, then read it back. */
export async function setLightExactly(ctx: VerbContext, name: string, percent: number | null) {
  await goto(ctx, '/config/tools/action', 'Open Settings > Tools > Actions');
  const id = await entityIdFor(ctx, name, 'light');
  const lines =
    percent === null
      ? ['action: light.turn_off', 'target:', `  entity_id: ${id}`]
      : ['action: light.turn_on', 'target:', `  entity_id: ${id}`, 'data:', `  brightness_pct: ${percent}`];
  await performAction(ctx, lines, percent === null ? `Turn off ${name}` : `Turn on ${name} at ${percent}%`);
  return lightReads(ctx, id, { on: percent !== null, percent });
}

/**
 * Add one action the way an editor offers it: press "Add action", search,
 * pick the named choice, and wait for its settings to open in the sidebar.
 */
export async function addAction(ctx: VerbContext, editor: string, search: string, choice: string) {
  await press(ctx, target('ha-button', { text: 'Add action', within: editor }), 'Press Add action');
  const searchBox = target('input', { within: ADD_DIALOG });
  await waitFor(ctx, searchBox, 'Wait for the list of actions');
  await type(ctx, searchBox, search, `Search for "${search}"`);
  await press(ctx, target('ha-list-item-button', { text: choice, within: ADD_DIALOG }), `Choose "${choice}"`);
  await waitFor(ctx, target('span[slot="title"]', { text: choice, within: SIDEBAR }), `Wait for the "${choice}" settings`);
}

/**
 * "Add target" in the sidebar, then one entity. Pickers list an entity and its
 * device under the same name; the entity row's second line is its kind
 * ("Light"), the device row's is the integration.
 */
export async function addTarget(ctx: VerbContext, name: string, kind: string) {
  await press(ctx, target('ha-button', { text: 'Add target', within: SIDEBAR }), 'Press Add target');
  const searchBox = target('input', { within: 'ha-picker-combo-box' });
  await waitFor(ctx, searchBox, 'Wait for the picker search');
  await type(ctx, searchBox, name, `Search for "${name}"`);
  await press(ctx, target('ha-list-item-option', { text: name, textIncludes: `${name} ${kind}` }), `Pick the ${name} ${kind.toLowerCase()}`);
  await waitFor(ctx, target('ha-list-item-button', { text: name, within: SIDEBAR }), `Wait for ${name} to be the target`);
}

/**
 * Save an editor that has changes: the Save button shows unsaved changes, is
 * pressed, and then shows none. `hadChanges` false means the editor never
 * registered the edit.
 */
export async function saveChanges(ctx: VerbContext, editor: string): Promise<{ hadChanges: boolean; saved: boolean }> {
  const hadChanges = await appears(ctx, target(`${SAVE_BUTTON}.dirty`, { within: editor }), 'Check the editor has unsaved changes', 5_000);
  await press(ctx, target(SAVE_BUTTON, { within: editor }), 'Press Save');
  const saved = await appears(ctx, target(`${SAVE_BUTTON}:not(.dirty)`, { within: editor }), 'Wait for the save', 10_000);
  return { hadChanges, saved };
}

/** Type a name into the naming dialog and confirm it. */
export async function nameInDialog(ctx: VerbContext, dialog: string, name: string, what: string) {
  const field = target('input', { within: dialog });
  await waitFor(ctx, field, `Wait for HA to ask for the ${what}'s name`);
  await type(ctx, field, name, `Name the ${what}`);
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: dialog }), 'Confirm the name');
}

/**
 * A list page (scripts, scenes, helpers) searched for one name, the way an
 * owner with many items finds one: the list renders only rows near the
 * screen. A list with nothing in it shows an empty state and no search box.
 */
export interface ListPage {
  path: string;
  picker: string;
  /** What the search box counts: "Search 3 scripts", "Search 1 script". */
  noun: string;
}

export async function listed(ctx: VerbContext, list: ListPage, name: string, timeoutMs: number, navigate = true): Promise<boolean> {
  if (navigate) await goto(ctx, list.path, `Open the ${list.noun} list`);
  const search = `input[placeholder$=" ${list.noun}s"], input[placeholder$=" ${list.noun}"]`;
  const settle = () =>
    until<{ search: boolean; cannotConnect: boolean }>(
      ctx,
      `(ha) => {
        const picker = ha.deepAll(${JSON.stringify(list.picker)})[0];
        const search = !!picker && ha.deepAll(${JSON.stringify(search)}, picker).some(ha.visible);
        // An empty list draws no table at all, only its "create your first" state.
        const empty = !!picker && !search && ha.deepAll('ha-fab, ha-button', picker).some(ha.visible) && !ha.deepAll('ha-data-table', picker).some(ha.visible);
        // A fresh page whose connection failed shows HA's "Unable to connect" screen.
        const cannotConnect = ha.deepAll('ha-init-page').some((page) => ha.visible(page) && ha.text(page).includes('Unable to connect'));
        return { done: search || empty || cannotConnect, search, empty, cannotConnect };
      }`,
      `Wait for the ${list.noun} list`,
      10_000,
    );
  let page = await settle();
  if (page.data?.cannotConnect) {
    // What a person does on that screen: press Retry now.
    await press(ctx, target('ha-button', { text: 'Retry now', within: 'ha-init-page' }), 'Press Retry now');
    page = await settle();
  }
  // Never read a page that failed to connect as "not listed": that would
  // pass every "is gone" check without looking.
  if (!page.satisfied || page.data?.cannotConnect) throw new Error(`The ${list.noun} list never drew`);
  if (!page.data?.search) return false;
  const box = target(search, { within: list.picker });
  await type(ctx, box, name, `Search for "${name}"`);
  return appears(ctx, target('div.mdc-data-table__row.clickable', { text: name, within: list.picker }), `Look for "${name}"`, timeoutMs);
}

/** The path the browser shows now. */
export async function currentPath(ctx: VerbContext): Promise<string> {
  const { path } = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Read the address');
  return path;
}

/**
 * Whether the automation editor offers something by this name when an owner
 * picks what an action should use: a new automation, Add action, and a search
 * for the exact name. Scripts show up as "Script: <name>" and as an entity;
 * scenes as an entity. HA says "No actions, blocks and targets found" when the
 * search found nothing, which is what proves the search ran.
 */
export async function offeredInAutomation(ctx: VerbContext, name: string): Promise<{ searched: boolean; offered: boolean; shown: string }> {
  await goto(ctx, '/config/automation/edit/new', 'Open a new automation');
  await press(ctx, target('ha-button', { text: 'Add action', within: 'ha-automation-editor' }), 'Press Add action');
  const searchBox = target('input', { within: ADD_DIALOG });
  await waitFor(ctx, searchBox, 'Wait for the list of actions');
  await type(ctx, searchBox, name, `Search for "${name}"`);
  const result = await until<{ offered: boolean; none: boolean; shown: string }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll(${JSON.stringify(ADD_DIALOG)})[0] ?? document;
      const rows = ha.deepAll('ha-list-item-button', dialog).filter(ha.visible).map(ha.text);
      const offered = rows.some((row) => row.split('\\n').some((line) => line.trim() === ${JSON.stringify(name)} || line.trim().endsWith(': ' + ${JSON.stringify(name)})));
      // The message wraps the search term in its own element, so match on text start.
      const none = ha.deepAll('*', dialog).some((el) => ha.visible(el) && (el.textContent ?? '').trim().startsWith('No actions, blocks and targets found'));
      return { done: offered || none, offered, none, shown: rows.join(' | ') };
    }`,
    `See what is offered for "${name}"`,
    10_000,
  );
  return { searched: result.satisfied, offered: result.data?.offered === true, shown: result.data?.shown ?? '' };
}

/** HA's slug for a name (frontend common/string/slugify), for plain ASCII names. */
export function slug(name: string): string {
  return name.toLowerCase().replace(/(\d),(?=\d)/g, '$1').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

// --- Scripts -----------------------------------------------------------------

const SCRIPT_EDITOR = 'ha-script-editor';
const SCRIPT_LIST: ListPage = { path: '/config/script/dashboard', picker: 'ha-script-picker', noun: 'script' };
const SAVED_SCRIPT = '/config/script/edit/(?!new$)[a-z0-9_]+$';

/** The script this scenario made under a feature name, with its id resolved. */
async function script(ctx: VerbContext, base: string): Promise<Made & { id: string }> {
  const found = made(ctx, 'script', base);
  if (found.id) return found as Made & { id: string };
  // Saved by a step that does not record ids (the shared "saves the script"):
  // a UI-made script's id is its entity's object id.
  const entity = await entityIdFor(ctx, found.name, 'script');
  const id = entity.slice('script.'.length);
  remember(ctx, 'script', base, { ...found, id });
  return { ...found, id };
}

async function openEditor(ctx: VerbContext, id: string, label: string) {
  await goto(ctx, `/config/script/edit/${id}`, label);
  await waitFor(ctx, target(EDITOR_MENU, { within: SCRIPT_EDITOR }), 'Wait for the script editor');
}

async function toYaml(ctx: VerbContext) {
  await editorMenu(ctx, SCRIPT_EDITOR, 'toggle_yaml_mode', 'Choose Edit in YAML');
  await waitFor(ctx, target('.cm-content', { within: 'ha-code-editor' }), 'Wait for the YAML editor');
}

async function toVisual(ctx: VerbContext) {
  await editorMenu(ctx, SCRIPT_EDITOR, 'toggle_yaml_mode', 'Choose Edit in visual editor');
  await waitFor(ctx, target('ha-button', { text: 'Add action', within: SCRIPT_EDITOR }), 'Wait for the visual editor');
}

/** The id in the address of the script editor that is open now. */
async function savedId(ctx: VerbContext): Promise<string | null> {
  const match = /\/config\/script\/edit\/([a-z0-9_]+)$/.exec(await currentPath(ctx));
  return match && match[1] !== 'new' ? match[1] : null;
}

/**
 * Write a new script in the YAML editor and save it. Used to set up a script
 * a scenario needs to exist; the steps under test use the visual editor.
 */
async function writeScript(ctx: VerbContext, base: string, body: (named: string) => Promise<string[]>): Promise<Made & { id: string }> {
  const named = unique(base);
  await goto(ctx, '/config/script/edit/new', 'Open a new script');
  await waitFor(ctx, target('ha-button', { text: 'Add action', within: SCRIPT_EDITOR }), 'Wait for the empty script editor');
  const lines = await body(named);
  await toYaml(ctx);
  await pasteYaml(ctx, [`alias: "${named}"`, ...lines], 'Paste the script YAML');
  // A new script that already has a name saves straight away, moving to the
  // address of its id.
  await press(ctx, target(SAVE_BUTTON, { within: SCRIPT_EDITOR }), 'Press Save');
  if (!(await waitForPath(ctx, SAVED_SCRIPT, 'Wait for the save', 10_000))) throw new Error(`Home Assistant did not save the script "${named}"`);
  const id = await savedId(ctx);
  if (!id) throw new Error(`The saved script "${named}" has no id in its address`);
  const record: Made = { name: named, id, previous: null };
  remember(ctx, 'script', base, record);
  return { ...record, id };
}

const turnOff = (entity: string) => ['  - action: light.turn_off', '    target:', `      entity_id: ${entity}`];

const turnOn = (entity: string) => ['  - action: light.turn_on', '    target:', `      entity_id: ${entity}`];

/**
 * What the visual editor shows of a script: each field (its name and the
 * kind of value it asks for) and each step (its header and the targets it
 * names). Two reads compare equal when nothing visible changed.
 */
async function visualRows(ctx: VerbContext): Promise<{ fields: string[]; steps: string[] }> {
  await waitFor(ctx, target('ha-button', { text: 'Add action', within: SCRIPT_EDITOR }), 'Wait for the visual editor');
  return read<{ fields: string[]; steps: string[] }>(
    ctx,
    `(ha) => {
      const editor = ha.deepAll(${JSON.stringify(SCRIPT_EDITOR)})[0] ?? document;
      const header = (row) => { const h = ha.deepAll('h3[slot="header"]', row)[0]; return h ? ha.text(h) : ''; };
      const fields = ha.deepAll('ha-script-field-row', editor).filter(ha.visible).map((row) => header(row));
      const steps = ha.deepAll('ha-automation-action-row', editor).filter(ha.visible).map((row) => {
        const chips = ha.deepAll('button.target', row).map(ha.text);
        return header(row) + (chips.length ? ' [' + chips.join(', ') + ']' : '');
      });
      return { fields, steps };
    }`,
    'Read the script in the visual editor',
  );
}

/** Top-level keys of the YAML shown, in order (alias, fields, sequence, ...). */
function topLevelKeys(lines: string[]): string[] {
  return lines.map((line) => /^([a-z_]+):/.exec(line)?.[1]).filter((key): key is string => !!key);
}

// The scripts the YAML-backed setup steps write. `variables:` at the top
// level is what frontend#54528 reordered on duplicate; a "Define variables"
// step is a variable the visual editor can show.
async function scriptBody(ctx: VerbContext, kind: 'turn-off' | 'variable-and-two-steps' | 'input-variable-two-steps' | 'then-fails', light: string | null) {
  const kitchen = await entityIdFor(ctx, light ?? 'Kitchen Lights', 'light');
  const bed = kind === 'variable-and-two-steps' || kind === 'input-variable-two-steps' ? await entityIdFor(ctx, 'Bed Light', 'light') : '';
  switch (kind) {
    case 'turn-off':
      return ['sequence:', ...turnOff(kitchen), 'mode: single'];
    case 'variable-and-two-steps':
      return ['variables:', '  bedtime: "22:30"', 'sequence:', ...turnOff(kitchen), ...turnOff(bed), 'mode: single'];
    case 'input-variable-two-steps':
      return [
        'fields:',
        '  room:',
        '    name: Room',
        '    selector:',
        '      text: {}',
        'sequence:',
        '  - variables:',
        '      bedtime: "22:30"',
        ...turnOff(kitchen),
        ...turnOff(bed),
        'mode: single',
      ];
    case 'then-fails':
      // No thermostat accepts 1000 degrees: HA rejects the call when the step
      // runs, a run-time failure the trace records against that step.
      return [
        'sequence:',
        ...turnOff(kitchen),
        '  - action: climate.set_temperature',
        '    target:',
        '      entity_id: climate.hvac',
        '    data:',
        '      temperature: 1000',
        'mode: single',
      ];
  }
}

export const verbs = {
  // --- Setting up scripts a scenario needs. ---

  async haveScript(ctx: VerbContext, body?: { script?: string; light?: string; kind?: string }) {
    const { script: base } = need('haveScript', body, 'script');
    const kind = (body?.kind ?? 'turn-off') as Parameters<typeof scriptBody>[1];
    const saved = await writeScript(ctx, base as string, () => scriptBody(ctx, kind, body?.light ?? null));
    // The editor stays open on the saved script; note what it shows so a
    // later step can tell whether a round trip through YAML changed anything.
    if (kind === 'input-variable-two-steps') ctx.state.set('scriptRowsBefore', await visualRows(ctx));
    return { saved: true, name: saved.name, path: `/config/script/edit/${saved.id}` };
  },

  async haveTwoScripts(ctx: VerbContext, body?: { first?: string; second?: string }) {
    const { first, second } = need('haveTwoScripts', body, 'first', 'second');
    await writeScript(ctx, first as string, () => scriptBody(ctx, 'turn-off', null));
    await writeScript(ctx, second as string, () => scriptBody(ctx, 'turn-off', null));
    return { saved: true };
  },

  // --- Making and changing a script in the visual editor. ---

  // Scripts > Create script > Create new script, then one "Turn off light"
  // step aimed at the light. A new script cannot be renamed yet (the editor's
  // Rename stays disabled until it is saved); HA asks for its name on Save.
  async create(ctx: VerbContext, body?: { light?: string }) {
    const { light } = need('create', body, 'light');
    await goto(ctx, SCRIPT_LIST.path, 'Open Scripts');
    await press(ctx, target(SAVE_BUTTON, { text: 'Create script', within: SCRIPT_LIST.picker }), 'Press Create script');
    const scratch = target('ha-list-item', { textIncludes: 'Create new script', within: 'ha-dialog-new-automation' });
    await waitFor(ctx, scratch, 'Wait for the new script dialog');
    await press(ctx, scratch, 'Start from scratch');
    await waitForPath(ctx, '/config/script/edit/new$', 'Wait for the empty editor', 10_000);
    await addAction(ctx, SCRIPT_EDITOR, 'turn off light', 'Turn off light');
    await addTarget(ctx, light as string, 'Light');
    return { added: true };
  },

  // Save a new script: HA asks for a name first, then moves to its address.
  async saveAs(ctx: VerbContext, body?: { script?: string }) {
    const { script: base } = need('saveAs', body, 'script');
    const named = unique(base as string);
    await press(ctx, target(SAVE_BUTTON, { within: SCRIPT_EDITOR }), 'Press Save');
    await nameInDialog(ctx, NAME_DIALOG, named, 'script');
    const saved = await waitForPath(ctx, SAVED_SCRIPT, 'Wait for the save', 10_000);
    const id = saved ? await savedId(ctx) : null;
    remember(ctx, 'script', base as string, { name: named, id, previous: null });
    return { saved: saved && id !== null, name: named };
  },

  // Opens the saved script and adds another "Turn off light" step.
  async addTurnOff(ctx: VerbContext, body?: { script?: string; light?: string }) {
    const { script: base, light } = need('addTurnOff', body, 'script', 'light');
    const found = await script(ctx, base as string);
    await openEditor(ctx, found.id, `Open ${found.name}`);
    await addAction(ctx, SCRIPT_EDITOR, 'turn off light', 'Turn off light');
    await addTarget(ctx, light as string, 'Light');
    return { added: true };
  },

  async saveChanges(ctx: VerbContext) {
    return saveChanges(ctx, SCRIPT_EDITOR);
  },

  // Editor menu > Rename, then Save: the script keeps its id, so whatever
  // calls it keeps working.
  async rename(ctx: VerbContext, body?: { script?: string; name?: string }) {
    const { script: base, name } = need('rename', body, 'script', 'name');
    const found = await script(ctx, base as string);
    const named = sameTag(found.name, name as string);
    await openEditor(ctx, found.id, `Open ${found.name}`);
    await editorMenu(ctx, SCRIPT_EDITOR, 'rename', 'Choose Rename');
    await nameInDialog(ctx, NAME_DIALOG, named, 'script');
    const { hadChanges, saved } = await saveChanges(ctx, SCRIPT_EDITOR);
    remember(ctx, 'script', name as string, { name: named, id: found.id, previous: found.name });
    return { hadChanges, saved };
  },

  async open(ctx: VerbContext, body?: { script?: string }) {
    const { script: base } = need('open', body, 'script');
    const found = await script(ctx, base as string);
    await openEditor(ctx, found.id, `Open ${found.name}`);
    return { opened: true };
  },

  async switchToYaml(ctx: VerbContext) {
    await toYaml(ctx);
    return { yaml: true };
  },

  async switchToVisual(ctx: VerbContext) {
    await toVisual(ctx);
    return { visual: true };
  },

  // Adds a step at the end of the YAML the editor shows, the way an owner
  // types one in: the YAML is read back and pasted with the step appended.
  async addStepInYaml(ctx: VerbContext, body?: { light?: string }) {
    const { light } = need('addStepInYaml', body, 'light');
    const lines = await yamlShown(ctx);
    const sequenceAt = lines.findIndex((line) => line.startsWith('sequence:'));
    if (sequenceAt < 0) throw new Error(`The YAML has no sequence: ${lines.join(' / ')}`);
    // The sequence ends at the next top-level key.
    let end = lines.findIndex((line, index) => index > sequenceAt && /^[a-z_]+:/.test(line));
    if (end < 0) end = lines.length;
    const entity = await entityIdFor(ctx, light as string, 'light');
    const step = turnOff(entity);
    await pasteYaml(ctx, [...lines.slice(0, end), ...step, ...lines.slice(end)].filter((line, index, all) => index < all.length - 1 || line !== ''), 'Paste the YAML with a third step');
    return { added: true };
  },

  async sameAsBefore(ctx: VerbContext) {
    const before = ctx.state.get('scriptRowsBefore') as { fields: string[]; steps: string[] } | undefined;
    if (!before) throw new Error('No reading of the script from before: the script must be set up with an input, a variable and two steps');
    const after = await visualRows(ctx);
    return {
      before: `${before.fields.join(', ')} || ${before.steps.join(' | ')}`,
      after: `${after.fields.join(', ')} || ${after.steps.join(' | ')}`,
      fieldsSame: JSON.stringify(before.fields) === JSON.stringify(after.fields) && after.fields.length === 1,
      stepsSame: JSON.stringify(before.steps) === JSON.stringify(after.steps) && after.steps.length === 3,
    };
  },

  // The steps the visual editor shows besides the variable definition.
  async stepsShown(ctx: VerbContext) {
    const { fields, steps } = await visualRows(ctx);
    const actions = steps.filter((step) => !step.startsWith('Define variables'));
    return { steps: actions.length, variableKept: steps.length - actions.length === 1, inputKept: fields.length === 1, shown: steps.join(' | ') };
  },

  // Editor menu > Duplicate opens a copy with no name; Save asks for one.
  async duplicate(ctx: VerbContext, body?: { script?: string; copy?: string }) {
    const { script: base, copy } = need('duplicate', body, 'script', 'copy');
    const found = await script(ctx, base as string);
    await openEditor(ctx, found.id, `Open ${found.name}`);
    await editorMenu(ctx, SCRIPT_EDITOR, 'duplicate', 'Choose Duplicate');
    const copying = await waitForPath(ctx, '/config/script/edit/new$', 'Wait for the copy to open', 10_000);
    const named = sameTag(found.name, copy as string);
    await press(ctx, target(SAVE_BUTTON, { within: SCRIPT_EDITOR }), 'Press Save');
    await nameInDialog(ctx, NAME_DIALOG, named, 'script');
    const saved = await waitForPath(ctx, SAVED_SCRIPT, 'Wait for the save', 10_000);
    const id = saved ? await savedId(ctx) : null;
    remember(ctx, 'script', copy as string, { name: named, id, previous: null });
    return { copying, saved: saved && id !== null };
  },

  // frontend#54558: a copy saved under a new name must get the id (and so the
  // entity id every picker shows) of that name, not one left over from the
  // original or generated. Reads the id from the copy's own address and the
  // entity HA lists under the copy's name.
  async copyNamedLikeIt(ctx: VerbContext, body?: { copy?: string }) {
    const { copy } = need('copyNamedLikeIt', body, 'copy');
    const found = made(ctx, 'script', copy as string);
    const entity = await entityIdFor(ctx, found.name, 'script');
    const offered = await offeredInAutomation(ctx, found.name);
    return {
      id: found.id,
      entity,
      idMatchesName: found.id === slug(found.name),
      entityMatchesName: entity === `script.${slug(found.name)}`,
      offeredByName: offered.offered,
    };
  },

  // frontend#54528: the copy's YAML keeps the original's order of sections.
  async yamlOrder(ctx: VerbContext) {
    const keys = topLevelKeys(await yamlShown(ctx));
    const at = (key: string) => keys.indexOf(key);
    return {
      keys: keys.join(', '),
      nameFirst: at('alias') === 0,
      variableBeforeSteps: at('variables') > 0 && at('variables') < at('sequence'),
    };
  },

  // Editor menu > Delete, then confirm; HA returns to the script list.
  async remove(ctx: VerbContext, body?: { script?: string }) {
    const { script: base } = need('remove', body, 'script');
    const found = await script(ctx, base as string);
    await openEditor(ctx, found.id, `Open ${found.name}`);
    await editorMenu(ctx, SCRIPT_EDITOR, 'delete', 'Choose Delete');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: PROMPT }), 'Confirm the delete');
    return { removed: await waitForPath(ctx, '/config/script/dashboard', 'Wait to land back on the list', 10_000) };
  },

  async offered(ctx: VerbContext, body?: { script?: string }) {
    const { script: base } = need('offered', body, 'script');
    return offeredInAutomation(ctx, made(ctx, 'script', base as string).name);
  },

  // --- Building a script that asks for a value, in YAML, one part at a time. ---

  async startNamed(ctx: VerbContext, body?: { script?: string }) {
    const { script: base } = need('startNamed', body, 'script');
    const named = unique(base as string);
    await goto(ctx, '/config/script/edit/new', 'Open a new script');
    await waitFor(ctx, target('ha-button', { text: 'Add action', within: SCRIPT_EDITOR }), 'Wait for the empty script editor');
    await toYaml(ctx);
    const draft = { alias: [`alias: "${named}"`], fields: [] as string[], sequence: ['sequence: []'] };
    await pasteYaml(ctx, [...draft.alias, ...draft.sequence, 'mode: single'], 'Name the script in YAML');
    ctx.state.set('scriptDraft', draft);
    remember(ctx, 'script', base as string, { name: named, id: null, previous: null });
    return { named: true };
  },

  // A required number the script's dialog asks for, prefilled with the default.
  async addNumberInput(ctx: VerbContext, body?: { field?: string; default?: string }) {
    const { field, default: fallback } = need('addNumberInput', body, 'field', 'default');
    const draft = ctx.state.get('scriptDraft') as { alias: string[]; fields: string[]; sequence: string[] } | undefined;
    if (!draft) throw new Error('No script being written: an earlier step must start one');
    const key = slug(field as string);
    draft.fields = ['fields:', `  ${key}:`, `    name: ${field}`, '    required: true', `    default: ${fallback}`, '    selector:', '      number:', '        min: 1', '        max: 100', '        mode: box'];
    await pasteYaml(ctx, [...draft.alias, ...draft.fields, ...draft.sequence, 'mode: single'], `Add the ${field} input in YAML`);
    ctx.state.set('scriptDraft', { ...draft, key });
    return { added: true };
  },

  async turnOnAtInput(ctx: VerbContext, body?: { light?: string }) {
    const { light } = need('turnOnAtInput', body, 'light');
    const draft = ctx.state.get('scriptDraft') as { alias: string[]; fields: string[]; sequence: string[]; key?: string } | undefined;
    if (!draft?.key) throw new Error('The script has no input to use yet: an earlier step must add one');
    const entity = await entityIdFor(ctx, light as string, 'light');
    draft.sequence = ['sequence:', ...turnOn(entity), '    data:', `      brightness_pct: "{{ ${draft.key} }}"`];
    await pasteYaml(ctx, [...draft.alias, ...draft.fields, ...draft.sequence, 'mode: single'], 'Add the step in YAML');
    ctx.state.set('scriptDraft', draft);
    return { added: true };
  },

  // From the script's own dialog: it asks for the inputs, then Run.
  async runWithNumber(ctx: VerbContext, body?: { script?: string; value?: string }) {
    const { script: base, value } = need('runWithNumber', body, 'script', 'value');
    const found = made(ctx, 'script', base as string);
    await goto(ctx, '/home', 'Open the Overview');
    const entity = await entityIdFor(ctx, found.name, 'script');
    const field = target('input', { within: MORE_INFO });
    await openEntity(ctx, entity, field, `Open the ${found.name} script`);
    await type(ctx, field, String(value), `Enter ${value}`);
    await press(ctx, target('ha-control-button', { text: 'Run', within: MORE_INFO }), `Run ${found.name}`);
    return { ran: true };
  },

  // --- Its traces. ---

  async openLatestTrace(ctx: VerbContext, body?: { script?: string }) {
    const { script: base } = need('openLatestTrace', body, 'script');
    const found = await script(ctx, base as string);
    await goto(ctx, `/config/script/trace/${found.id}`, `Open the traces of ${found.name}`);
    const traced = await appears(ctx, target('hat-graph-node', { within: 'ha-script-trace' }), 'Wait for the latest run', 10_000);
    return { traced };
  },

  // The steps of the trace on screen in the order they ran, as HA names them
  // for a screen reader: "<step>, executed", "<step>, error".
  async traceSteps(ctx: VerbContext) {
    const { drawn } = await read<{ drawn: string[] }>(
      ctx,
      `(ha) => ({ drawn: ha.deepAll('hat-graph-node', ha.deepAll('ha-script-trace')[0] ?? document).map((n) => n.getAttribute('aria-label') ?? '').filter(Boolean) })`,
      'Read the steps of the run',
    );
    return {
      drawn: drawn.join(' | '),
      count: drawn.length,
      lightStepFirst: drawn[0] === 'Turn off light, executed',
      thenThermostat: (drawn[1] ?? '').startsWith('Set thermostat target temperature'),
      lightStepSucceeded: drawn[0]?.endsWith(', executed') === true,
    };
  },

  // Selects the step that failed and reads the reason HA gives beside it.
  async failedStep(ctx: VerbContext) {
    const { index, drawn } = await read<{ index: number; drawn: string[] }>(
      ctx,
      `(ha) => {
        const nodes = ha.deepAll('hat-graph-node', ha.deepAll('ha-script-trace')[0] ?? document);
        const drawn = nodes.map((n) => n.getAttribute('aria-label') ?? '');
        return { index: drawn.findIndex((label) => label.endsWith(', error') || label.endsWith(', failed')), drawn };
      }`,
      'Find the step that failed',
    );
    if (index < 0) return { failedStep: '', reason: '', shown: drawn.join(' | ') };
    // Nodes are not siblings of one parent, so pick the failed one by its label.
    await press(ctx, target(`hat-graph-node[aria-label="${drawn[index]}"]`, { within: 'ha-script-trace' }), `Select "${drawn[index]}"`);
    const reason = await until<{ reason: string }>(
      ctx,
      `(ha) => {
        const trace = ha.deepAll('ha-script-trace')[0] ?? document;
        const details = ha.deepAll('ha-trace-path-details', trace)[0];
        const line = details ? ha.deepAll('div.error', details).filter(ha.visible).map(ha.text).find((text) => text.startsWith('Error:')) : undefined;
        return { done: !!line, reason: line ?? '' };
      }`,
      'Read why the step failed',
      10_000,
    );
    return { failedStep: drawn[index], reason: reason.data?.reason ?? '', shown: drawn.join(' | ') };
  },

  // --- Running it. ---

  // From the script's own dialog, the Run button, as a dashboard tap would.
  async run(ctx: VerbContext, body?: { script?: string }) {
    const { script: base } = need('run', body, 'script');
    const found = made(ctx, 'script', base as string);
    await goto(ctx, '/home', 'Open the Overview');
    const entity = await entityIdFor(ctx, found.name, 'script');
    const runButton = target('ha-control-button', { text: 'Run', within: MORE_INFO });
    await openEntity(ctx, entity, runButton, `Open the ${found.name} script`);
    await press(ctx, runButton, `Run ${found.name}`);
    return { ran: true };
  },

  // An automation with no trigger of its own whose one action runs the
  // script, written in YAML and saved. It is started from its own menu: a
  // trigger on a shared demo device would fire every time any later scenario
  // used that device. Leaves the automation's id where the automation steps
  // ("opens the automation", "runs the automation") look for it.
  async haveAutomationRunning(ctx: VerbContext, body?: { automation?: string; script?: string }) {
    const { automation, script: base } = need('haveAutomationRunning', body, 'automation', 'script');
    const found = await script(ctx, base as string);
    const named = unique(automation as string);
    await goto(ctx, '/config/automation/edit/new', 'Open a new automation');
    await waitFor(ctx, target('ha-button', { text: 'Add trigger', within: 'ha-automation-editor' }), 'Wait for the automation editor');
    await editorMenu(ctx, 'ha-automation-editor', 'toggle_yaml_mode', 'Choose Edit in YAML');
    await waitFor(ctx, target('.cm-content', { within: 'ha-code-editor' }), 'Wait for the YAML editor');
    await pasteYaml(
      ctx,
      [`alias: "${named}"`, 'description: ""', 'triggers: []', 'conditions: []', 'actions:', `  - action: script.${found.id}`, 'mode: single'],
      'Paste the automation YAML',
    );
    await press(ctx, target(SAVE_BUTTON, { within: 'ha-automation-editor' }), 'Press Save');
    const saved = await waitForPath(ctx, '/config/automation/edit/\\d+$', 'Wait for the save', 10_000);
    const match = /\/config\/automation\/edit\/(\d+)$/.exec(await currentPath(ctx));
    if (match) ctx.state.set('automationId', match[1]);
    ctx.state.set('automationName', named);
    return { saved: saved && match !== null };
  },

  // Someone opens a script's editor by its address (a bookmark, a shared
  // link). `path` comes from the step that made the script, which may have
  // been another person's.
  async tryToOpen(ctx: VerbContext, body?: { script?: string; path?: string }) {
    const { script: base, path } = need('tryToOpen', body, 'script', 'path');
    return attemptToOpen(ctx, 'Scripts', { path: path as string, landmark: SCRIPT_EDITOR, label: `the script "${base}"` });
  },

  // --- Keeping scripts organized. ---

  // Editor menu > Assign category, creating the category from its picker.
  async categorize(ctx: VerbContext, body?: { script?: string; category?: string }) {
    const { script: base, category } = need('categorize', body, 'script', 'category');
    const found = await script(ctx, base as string);
    const named = unique(category as string);
    await openEditor(ctx, found.id, `Open ${found.name}`);
    await editorMenu(ctx, SCRIPT_EDITOR, 'category', 'Choose Assign category');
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
    remember(ctx, 'category', category as string, { name: named, id: null, previous: null });
    return { filed: true };
  },

  // Editor menu > Settings > Labels > Add label, creating the label, Update.
  async label(ctx: VerbContext, body?: { script?: string; label?: string }) {
    const { script: base, label } = need('label', body, 'script', 'label');
    const found = await script(ctx, base as string);
    const named = unique(label as string);
    await openEditor(ctx, found.id, `Open ${found.name}`);
    await editorMenu(ctx, SCRIPT_EDITOR, 'settings', 'Choose Settings');
    const addLabel = target('ha-button', { text: 'Add label', within: 'ha-labels-picker' });
    await waitFor(ctx, addLabel, 'Wait for the settings');
    await press(ctx, addLabel, 'Press Add label');
    const searchBox = target('input', { within: 'ha-picker-combo-box' });
    await waitFor(ctx, searchBox, 'Wait for the label search');
    await type(ctx, searchBox, named, 'Type the new label');
    await press(ctx, target('ha-list-item-option', { textIncludes: 'Add new label' }), 'Choose Add new label');
    const create = target('ha-button[slot="primaryAction"]', { within: 'dialog-label-detail' });
    await waitFor(ctx, create, 'Wait for the new label dialog');
    await press(ctx, create, 'Press Create');
    await waitFor(ctx, target('ha-input-chip', { textIncludes: named, within: 'ha-labels-picker' }), 'Wait for the label on the script');
    await press(ctx, target('ha-button', { text: 'Update', within: MORE_INFO }), 'Press Update');
    const saved = await until<{ open: boolean }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll(${JSON.stringify(MORE_INFO)})[0];
        const update = dialog ? ha.deepAll('ha-button', dialog).find((b) => ha.text(b) === 'Update' && ha.visible(b)) : null;
        return { done: !update || ha.disabled(update), open: !!update };
      }`,
      'Wait for the settings to save',
      10_000,
    );
    remember(ctx, 'label', label as string, { name: named, id: null, previous: null });
    return { labeled: saved.satisfied };
  },

  async groupByCategory(ctx: VerbContext) {
    await goto(ctx, SCRIPT_LIST.path, 'Open Scripts');
    const chip = target('ha-assist-chip', { textIncludes: 'Group by', within: SCRIPT_LIST.picker });
    await waitFor(ctx, chip, 'Wait for the script list');
    await press(ctx, chip, 'Open Group by');
    await press(ctx, target('ha-dropdown-item', { text: 'Category', within: SCRIPT_LIST.picker }), 'Group by Category');
    return { grouped: await appears(ctx, target('div.mdc-data-table__row.group-header-row', { within: SCRIPT_LIST.picker }), 'Wait for the group headings', 10_000) };
  },

  // The script's row sits below its category's heading, with no other
  // heading in between, once the list is searched for the script.
  async underCategory(ctx: VerbContext, body?: { script?: string; category?: string }) {
    const { script: base, category } = need('underCategory', body, 'script', 'category');
    const name = made(ctx, 'script', base as string).name;
    const heading = made(ctx, 'category', category as string).name;
    const rowShown = await listed(ctx, SCRIPT_LIST, name, 10_000, false);
    const headingShown = await appears(ctx, target('div.mdc-data-table__row.group-header-row', { text: heading, within: SCRIPT_LIST.picker }), `Wait for the ${heading} heading`, 10_000);
    if (!rowShown || !headingShown) return { rowShown, headingShown, underIt: false };
    const { underIt } = await read<{ underIt: boolean }>(
      ctx,
      `(ha) => {
        const picker = ha.deepAll(${JSON.stringify(SCRIPT_LIST.picker)})[0] ?? document;
        const top = (el) => el.getBoundingClientRect().top;
        const headings = ha.deepAll('div.mdc-data-table__row.group-header-row', picker).filter(ha.visible);
        const heading = headings.find((h) => ha.text(h) === ${JSON.stringify(heading)});
        const row = ha.deepAll('div.mdc-data-table__row.clickable', picker).filter(ha.visible)
          .find((r) => ha.text(r).split('\\n').map((l) => l.trim()).includes(${JSON.stringify(name)}));
        if (!heading || !row) return { underIt: false };
        const between = headings.some((h) => h !== heading && top(h) > top(heading) && top(h) < top(row));
        return { underIt: top(row) > top(heading) && !between };
      }`,
      'Read where the script is listed',
    );
    return { rowShown, headingShown, underIt };
  },

  // Filters > Labels > the label. The list's search is cleared first so only
  // the filter decides what shows.
  async filterByLabel(ctx: VerbContext, body?: { label?: string }) {
    const { label } = need('filterByLabel', body, 'label');
    const named = made(ctx, 'label', label as string).name;
    await goto(ctx, SCRIPT_LIST.path, 'Open Scripts');
    await waitFor(ctx, target('ha-assist-chip', { within: 'ha-filter-pane-chip' }), 'Wait for the script list');
    const clear = target('button[aria-label="Clear"]', { within: SCRIPT_LIST.picker });
    if (await appears(ctx, clear, 'Look for a search to clear', 1_000)) await press(ctx, clear, 'Clear the search');
    await press(ctx, target('ha-assist-chip', { within: 'ha-filter-pane-chip' }), 'Open the filters');
    await press(ctx, target('div[slot="header"]', { text: 'Labels', within: 'ha-filter-labels' }), 'Open Labels');
    const option = target('ha-check-list-item', { text: named, within: 'ha-filter-labels' });
    await waitFor(ctx, option, `Wait for the ${named} label`);
    await press(ctx, option, `Filter by ${named}`);
    return { filtered: true };
  },

  // Reads the filtered list in place: which of the two names it shows.
  async filteredShows(ctx: VerbContext, body?: { shown?: string; hidden?: string }) {
    const { shown, hidden } = need('filteredShows', body, 'shown', 'hidden');
    const want = made(ctx, 'script', shown as string).name;
    const not = made(ctx, 'script', hidden as string).name;
    const seen = await until<{ rows: string[]; hasShown: boolean; hasHidden: boolean }>(
      ctx,
      `(ha) => {
        const picker = ha.deepAll(${JSON.stringify(SCRIPT_LIST.picker)})[0] ?? document;
        const rows = ha.deepAll('div.mdc-data-table__row.clickable', picker).filter(ha.visible).map((r) => ha.text(r).split('\\n')[0].trim());
        const hasShown = rows.includes(${JSON.stringify(want)});
        const hasHidden = rows.includes(${JSON.stringify(not)});
        return { done: hasShown && !hasHidden, rows, hasShown, hasHidden };
      }`,
      'Read the filtered list',
      10_000,
    );
    return { hasShown: seen.data?.hasShown === true, hasHidden: seen.data?.hasHidden === true, rows: (seen.data?.rows ?? []).join(' | ') };
  },

  // --- A dashboard button that runs it. ---

  // On the dashboard the dashboards steps made (its address is in
  // `dashboardPath`): Edit dashboard > menu > Raw configuration editor, a
  // button card for the script, Save, close, Done.
  async addButtonToDashboard(ctx: VerbContext, body?: { script?: string }) {
    const { script: base } = need('addButtonToDashboard', body, 'script');
    const found = await script(ctx, base as string);
    const path = ctx.state.get('dashboardPath');
    if (typeof path !== 'string') throw new Error('No dashboard made yet: an earlier step must create one');
    await goto(ctx, path, 'Open the dashboard');
    const edit = target('button[aria-label^="Edit dashboard"]');
    await waitFor(ctx, edit, 'Wait for the dashboard', 15_000);
    await press(ctx, edit, 'Edit the dashboard');
    await press(ctx, target('button[aria-label="Open dashboard menu"]'), 'Open the dashboard menu');
    await press(ctx, target('ha-dropdown-item', { text: 'Raw configuration editor' }), 'Choose Raw configuration editor');
    await waitFor(ctx, target('.cm-content', { within: 'hui-editor' }), 'Wait for the configuration');
    await pasteYaml(
      ctx,
      ['views:', '  - title: Home', '    cards:', '      - type: button', `        entity: script.${found.id}`, `        name: "${found.name}"`, '        tap_action:', '          action: toggle'],
      'Write a button for the script',
      'hui-editor',
    );
    await press(ctx, target('ha-button', { text: 'Save', within: 'hui-editor' }), 'Press Save');
    const saved = await until<{ saved: boolean }>(
      ctx,
      `(ha) => {
        const editor = ha.deepAll('hui-editor')[0];
        const text = editor ? ha.deepAll('*', editor).filter((el) => el.children.length === 0 && ha.visible(el)).map(ha.text) : [];
        return { done: text.includes('Saved'), saved: text.includes('Saved') };
      }`,
      'Wait for the configuration to save',
      10_000,
    );
    await press(ctx, target('button[aria-label="Close"]', { within: 'hui-editor' }), 'Close the configuration');
    await press(ctx, target('ha-button.exit-edit-mode', { text: 'Done' }), 'Press Done', 15_000);
    const shown = await appears(ctx, target('hui-button-card', { textIncludes: found.name }), 'Wait for the button on the dashboard', 15_000);
    return { saved: saved.satisfied, shown };
  },

  async pressDashboardButton(ctx: VerbContext, body?: { script?: string }) {
    const { script: base } = need('pressDashboardButton', body, 'script');
    const found = made(ctx, 'script', base as string);
    const path = ctx.state.get('dashboardPath');
    if (typeof path !== 'string') throw new Error('No dashboard made yet: an earlier step must create one');
    await goto(ctx, path, 'Open the dashboard');
    const button = target('hui-button-card', { textIncludes: found.name });
    await waitFor(ctx, button, 'Wait for the button', 15_000);
    await press(ctx, button, `Press the ${found.name} button`);
    return { pressed: true };
  },

  // --- What the script list shows. ---

  async isListed(ctx: VerbContext, body?: { script?: string }) {
    const { script: base } = need('isListed', body, 'script');
    const found = made(ctx, 'script', base as string);
    return { name: found.name, listed: await listed(ctx, SCRIPT_LIST, found.name, 10_000) };
  },

  // After a reload or a restart: reads the list the page shows if it is the
  // script list, otherwise opens it.
  async stillListed(ctx: VerbContext, body?: { script?: string }) {
    const { script: base } = need('stillListed', body, 'script');
    const found = made(ctx, 'script', base as string);
    const onList = (await currentPath(ctx)).startsWith(SCRIPT_LIST.path);
    return { name: found.name, listed: await listed(ctx, SCRIPT_LIST, found.name, 10_000, !onList) };
  },

  async isNotListed(ctx: VerbContext, body?: { script?: string }) {
    const { script: base } = need('isNotListed', body, 'script');
    const all = (ctx.state.get('made:script') ?? {}) as Record<string, Made>;
    // A name a rename left behind is that script's `previous`.
    const renamed = Object.values(all).find((entry) => entry.previous && entry.previous.split(' ').slice(0, -1).join(' ') === base);
    const name = renamed?.previous ?? made(ctx, 'script', base as string).name;
    // Deleting lands on the list already; read it there rather than reload it
    // while Home Assistant is still navigating back to it.
    const onList = (await currentPath(ctx)).startsWith(SCRIPT_LIST.path);
    return { name, listed: await listed(ctx, SCRIPT_LIST, name, ABSENT_AFTER_MS, !onList) };
  },
};

export const verbsMeta = {
  haveScript: { title: 'Have a saved script' },
  haveTwoScripts: { title: 'Have two saved scripts' },
  open: { title: 'Open the script' },
  switchToYaml: { title: 'Switch the script editor to YAML' },
  switchToVisual: { title: 'Switch the script editor back to visual' },
  addStepInYaml: { title: 'Add a step in the YAML' },
  sameAsBefore: { title: 'Compare the script with how it was' },
  stepsShown: { title: "Count the script's steps" },
  duplicate: { title: 'Duplicate the script' },
  copyNamedLikeIt: { title: "Check the copy's id follows its name" },
  yamlOrder: { title: "Read the order of the script's YAML" },
  remove: { title: 'Delete the script' },
  offered: { title: 'See whether an automation can pick the script' },
  startNamed: { title: 'Start a script in YAML' },
  addNumberInput: { title: 'Give the script a number input' },
  turnOnAtInput: { title: 'Turn on a light at the input brightness' },
  runWithNumber: { title: 'Run the script with a value' },
  openLatestTrace: { title: "Open the script's latest trace" },
  traceSteps: { title: 'Read the steps of the run' },
  failedStep: { title: 'Read which step failed and why' },
  stillListed: { title: 'Check the script is still listed' },
  create: { title: 'Create a script in the visual editor' },
  saveAs: { title: 'Save the new script under a name' },
  addTurnOff: { title: 'Add a step to the script' },
  saveChanges: { title: 'Save the changes to the script' },
  rename: { title: 'Rename the script' },
  haveAutomationRunning: { title: 'Have an automation that runs the script' },
  tryToOpen: { title: 'Try to open the script' },
  categorize: { title: 'Put the script in a new category' },
  label: { title: 'Give the script a new label' },
  groupByCategory: { title: 'Group the script list by category' },
  underCategory: { title: "Check the script is under its category's heading" },
  filterByLabel: { title: 'Filter the script list by a label' },
  filteredShows: { title: 'Read the filtered script list' },
  addButtonToDashboard: { title: 'Add a button for the script to the dashboard' },
  pressDashboardButton: { title: 'Press the dashboard button' },
  run: { title: 'Run the script' },
  isListed: { title: 'Find the script in the list' },
  isNotListed: { title: 'Check the script is not in the list' },
};
