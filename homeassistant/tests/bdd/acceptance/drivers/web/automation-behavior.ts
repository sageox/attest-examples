import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, goto, observe, press, read, target, type, until, waitFor, waitForPath } from './home.js';
import { markOne } from './more-info.js';
import { appears, EDITOR_MENU, editorMenu, made, type Made, MORE_INFO, need, openEntity, pasteYaml, remember, SAVE_BUTTON, unique } from './scripts.js';
import { performActionYaml } from './tools.js';

// How automations behave over time, as Home Assistant's own docs describe it:
// modes, restarts and reloads during a delay or a "for" wait, timers that
// survive a restart, triggers that need a crossing, unavailable recovery,
// trigger IDs, waits, target behaviors and the start trigger.
//
// Everything a scenario builds is its own: toggle, timer and counter helpers
// with a per-run tag, automations and scripts pasted as YAML into their
// editors and saved, so the scenario reads which device it means by name and
// the driver resolves the entity behind it. Toggle helpers stand in for the
// lights, doors and sensors: unlike the demo lights, which reset to their
// defaults whenever Home Assistant starts, a toggle keeps its state across a
// restart the way a real bulb stays lit. A run that a restart dropped then
// shows as a light left on, not as a light the demo happened to reset.
//
// Timing is read from Home Assistant's own clock (each state's last_changed),
// never from the browser's: "turned off 20 seconds after the motion" compares
// two timestamps HA wrote. Watches ("stays on for 20 seconds") poll HA's REST
// states over a bounded window; nothing sleeps. Those REST checks take no
// screenshot, like the shared device-state check: the page on screen is not
// what they read.

const AUTOMATION_EDITOR = 'ha-automation-editor';
const SCRIPT_EDITOR = 'ha-script-editor';
const SAVED_AUTOMATION = '/config/automation/edit/\\d+$';
const SAVED_SCRIPT = '/config/script/edit/(?!new$)[a-z0-9_]+$';
const CREATE_DIALOG = 'dialog-helper-detail';
const MODE_DIALOG = 'ha-dialog-automation-mode';

// How far a change may land from the time it was due, in seconds, on HA's
// clock. A delay or a "for" wait ends within milliseconds of its time on an
// idle instance; the upper bound leaves room for an event loop slowed by the
// other instances on this host. The lower bound only absorbs rounding.
const EARLY_TOLERANCE_S = 0.25;
const LATE_TOLERANCE_S = 1.5;
// Two starts closer than this cannot be told apart with the tolerance above,
// so a "second start during the run" that came sooner proves nothing.
const MIN_GAP_S = 2;
// A timer that finished and the light its automation turned off: the
// automation runs within milliseconds; the margin covers a loaded host.
const TIMER_TOLERANCE_S = 2;

// --- Small facts ------------------------------------------------------------

/** Milliseconds since the epoch from HA's ISO time (microseconds trimmed for Date.parse). */
function haTime(iso: string): number {
  const trimmed = iso.replace(/(\.\d{3})\d+/, '$1');
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) throw new Error(`Home Assistant reported a time that does not parse: "${iso}"`);
  return ms;
}

function seconds(value: string | undefined, what: string): number {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) throw new Error(`${what} must be a number of seconds, not "${String(value)}"`);
  return number;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** "45 seconds", "10 minutes" or "3 seconds" as a number of seconds. */
function durationOf(text: string): number {
  const match = /^(\d+)\s*(second|seconds|minute|minutes)$/.exec(text.trim());
  if (!match) throw new Error(`A duration reads like "45 seconds" or "10 minutes", not "${text}"`);
  return Number(match[1]) * (match[2].startsWith('minute') ? 60 : 1);
}

interface State extends JsonObject {
  entity_id: string;
  state: string;
  last_changed: string;
  attributes: JsonObject;
}

/** One entity's state over REST, polled until `done` (page-side source over the state, or null when missing). */
async function stateWhere(ctx: VerbContext, entityId: string, done: string, label: string, timeoutMs: number) {
  const seen = await observe<{ found: boolean; state: State | null }>(
    ctx,
    '/api/states',
    `(states) => {
      const s = states.find((x) => x.entity_id === ${JSON.stringify(entityId)}) || null;
      return { done: !!(${done})(s), found: !!s, state: s };
    }`,
    label,
    timeoutMs,
  );
  return { reachable: seen.reachable, satisfied: seen.satisfied, found: seen.data?.found === true, state: (seen.data?.state ?? null) as State | null };
}

async function stateNow(ctx: VerbContext, entityId: string, label: string): Promise<State> {
  const seen = await stateWhere(ctx, entityId, '(s) => !!s', label, 10_000);
  if (!seen.state) throw new Error(`${label}: Home Assistant reports no ${entityId}`);
  return seen.state;
}

/**
 * The entity behind a name the scenario uses: a helper this scenario made
 * (its per-run name) or a demo device by its own name. Cached per scenario.
 */
async function entityOf(ctx: VerbContext, base: string): Promise<{ id: string; name: string; domain: string }> {
  const cached = ctx.state.get(`entity:${base}`) as { id: string; name: string; domain: string } | undefined;
  if (cached) return cached;
  const helpers = (ctx.state.get('made:helper') ?? {}) as Record<string, Made>;
  const helper = helpers[base];
  const name = helper ? helper.name : base;
  const domain = helper?.id ?? null;
  const seen = await observe<{ ids: string[] }>(
    ctx,
    '/api/states',
    `(states) => {
      const ids = states
        .filter((s) => s.attributes && s.attributes.friendly_name === ${JSON.stringify(name)})
        .filter((s) => ${JSON.stringify(domain)} ? s.entity_id.startsWith(${JSON.stringify(`${domain ?? ''}.`)}) : !/^(automation|script)\\./.test(s.entity_id))
        .map((s) => s.entity_id);
      return { done: ids.length === 1, ids };
    }`,
    `Find "${name}" in Home Assistant`,
    15_000,
  );
  const ids = seen.data?.ids ?? [];
  if (ids.length !== 1) throw new Error(`Expected one entity named "${name}", found ${ids.length}${ids.length ? `: ${ids.join(', ')}` : ''}`);
  const found = { id: ids[0], name, domain: ids[0].split('.')[0] };
  ctx.state.set(`entity:${base}`, found);
  return found;
}

/** The automation entity this scenario saved under `base`: its entity id, from its config id. */
async function automationEntity(ctx: VerbContext, base: string): Promise<{ id: string; name: string; configId: string }> {
  const found = made(ctx, 'automation', base);
  const configId = String(found.id);
  const seen = await observe<{ id: string | null }>(
    ctx,
    '/api/states',
    `(states) => {
      const s = states.find((x) => x.entity_id.startsWith('automation.') && x.attributes && String(x.attributes.id) === ${JSON.stringify(configId)});
      return { done: !!s, id: s ? s.entity_id : null };
    }`,
    `Find the automation "${found.name}" in Home Assistant`,
    15_000,
  );
  if (!seen.data?.id) throw new Error(`Home Assistant reports no automation for "${found.name}" (id ${configId})`);
  return { id: seen.data.id, name: found.name, configId };
}

// --- When things switched on, as HA recorded it -----------------------------

interface SwitchedOn extends JsonObject {
  /** HA's last_changed of the switch to on. */
  ha: string;
  /** The driver's clock when HA was seen reporting it: the start of a watch window. */
  local: number;
}

function switchedOn(ctx: VerbContext, base: string): SwitchedOn[] {
  return (ctx.state.get(`switchedOn:${base}`) ?? []) as SwitchedOn[];
}

function noteSwitchedOn(ctx: VerbContext, base: string, ha: string) {
  ctx.state.set(`switchedOn:${base}`, [...switchedOn(ctx, base), { ha, local: Date.now() }]);
}

function lastSwitchedOn(ctx: VerbContext, base: string, back = 0): SwitchedOn {
  const all = switchedOn(ctx, base);
  const found = all[all.length - 1 - back];
  if (!found) throw new Error(`"${base}" has not switched on ${back + 1} time(s) in this scenario yet`);
  return found;
}

// --- Toggles ----------------------------------------------------------------

const SWITCH = target('ha-control-switch', { within: MORE_INFO });

/** Open a toggle's own dialog, the way a person taps it on a dashboard. */
async function openToggle(ctx: VerbContext, base: string) {
  const { id, name } = await entityOf(ctx, base);
  await openEntity(ctx, id, SWITCH, `Open ${name}`);
}

/**
 * With the toggle's dialog open, switch it to `wanted` and wait for HA to
 * report the change (a new last_changed). Notes when it switched on.
 */
async function switchTo(ctx: VerbContext, base: string, wanted: 'on' | 'off'): Promise<{ switched: boolean; at: string | null }> {
  const { id, name } = await entityOf(ctx, base);
  const before = await stateNow(ctx, id, `Read ${name}`);
  if (before.state === wanted) return { switched: false, at: null };
  await press(ctx, SWITCH, `Switch ${name} ${wanted}`);
  const after = await stateWhere(ctx, id, `(s) => !!s && s.state === ${JSON.stringify(wanted)} && s.last_changed !== ${JSON.stringify(before.last_changed)}`, `Wait for Home Assistant to report ${name} ${wanted}`, 10_000);
  if (!after.satisfied || !after.state) return { switched: false, at: null };
  if (wanted === 'on') noteSwitchedOn(ctx, base, after.state.last_changed);
  return { switched: true, at: after.state.last_changed };
}

/** Whether the automation has a run going right now (its `current` count of runs). */
async function runsInProgress(ctx: VerbContext, base: string): Promise<number> {
  const automation = await automationEntity(ctx, base);
  const state = await stateNow(ctx, automation.id, `Read whether ${automation.name} is running`);
  return Number(state.attributes.current ?? 0);
}

// --- Helpers this scenario creates ------------------------------------------

/** Settings > Helpers > Create helper > `kind`, then wait for its form. */
async function startHelper(ctx: VerbContext, kind: string, form: string) {
  await goto(ctx, '/config/helpers', 'Open Helpers');
  const create = target('ha-button[slot="fab"]', { text: 'Create helper', within: 'ha-config-helpers' });
  await waitFor(ctx, create, 'Wait for Helpers', 20_000);
  await press(ctx, create, 'Press Create helper');
  // The list loads every helper integration's name first; on a busy host
  // that has taken over 10 s.
  const choice = target('ha-list-item', { text: kind, within: CREATE_DIALOG });
  await waitFor(ctx, choice, 'Wait for the kinds of helper', 30_000);
  await press(ctx, choice, `Choose ${kind}`);
  await waitFor(ctx, target('ha-input', { within: form }), `Wait for the ${kind.toLowerCase()} form`);
}

/** The native input of the form field labeled `label` in the create dialog. */
async function formField(ctx: VerbContext, form: string, label: string) {
  return target(
    await markOne(
      ctx,
      `(ha) => ha.deepAll('ha-input', ha.deepAll(${JSON.stringify(form)})[0] || document).filter((h) => ha.visible(h) && h.label === ${JSON.stringify(label)}).map((h) => ha.deepAll('input', h)[0])`,
      `Find the "${label}" field`,
    ),
  );
}

/** Press Create and wait until HA reports the helper by its name; remember it under `base`. */
async function finishHelper(ctx: VerbContext, base: string, named: string, domain: string): Promise<boolean> {
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: CREATE_DIALOG }), 'Press Create');
  remember(ctx, 'helper', base, { name: named, id: domain, previous: null });
  const seen = await observe(
    ctx,
    '/api/states',
    `(states) => ({ done: states.some((s) => s.entity_id.startsWith(${JSON.stringify(`${domain}.`)}) && s.attributes && s.attributes.friendly_name === ${JSON.stringify(named)}) })`,
    `Wait for Home Assistant to create ${named}`,
    15_000,
  );
  return seen.satisfied;
}

// --- Automations and scripts as YAML ----------------------------------------

type Params = Record<string, string>;

const quoted = (text: string) => JSON.stringify(text);

/** A service call on one entity, its domain taken from the entity. */
async function act(ctx: VerbContext, base: string, service: string, indent: string): Promise<string[]> {
  const { id, domain } = await entityOf(ctx, base);
  return [`${indent}- action: ${domain}.${service}`, `${indent}  target:`, `${indent}    entity_id: ${id}`];
}

async function stateTrigger(ctx: VerbContext, base: string, to: string, extra: string[] = []): Promise<string[]> {
  const { id } = await entityOf(ctx, base);
  return ['  - trigger: state', `    entity_id: ${id}`, `    to: ${quoted(to)}`, ...extra];
}

async function idList(ctx: VerbContext, bases: string[]): Promise<string> {
  const ids: string[] = [];
  for (const base of bases) ids.push((await entityOf(ctx, base)).id);
  return `[${ids.join(', ')}]`;
}

/**
 * The automations a step can ask for, by shape. Each returns the YAML after
 * `alias:` and `description:`. Names in `p` are what the feature calls things.
 */
const AUTOMATIONS: Record<string, (ctx: VerbContext, p: Params) => Promise<string[]>> = {
  // On when the trigger turns on, off again after a delay, in Single mode.
  async 'delay-off'(ctx, p) {
    return [
      'triggers:',
      ...(await stateTrigger(ctx, p.trigger, 'on')),
      'conditions: []',
      'actions:',
      ...(await act(ctx, p.light, 'turn_on', '  ')),
      '  - delay:',
      `      seconds: ${seconds(p.seconds, 'The delay')}`,
      ...(await act(ctx, p.light, 'turn_off', '  ')),
      'mode: single',
    ];
  },
  // On once the trigger has been on for a while (a "For at least" wait).
  async 'for-on'(ctx, p) {
    return ['triggers:', ...(await stateTrigger(ctx, p.trigger, 'on', ['    for:', `      seconds: ${seconds(p.seconds, 'The wait')}`])), 'conditions: []', 'actions:', ...(await act(ctx, p.light, 'turn_on', '  ')), 'mode: single'];
  },
  // Nothing starts it; it only exists to be edited and saved.
  async unrelated() {
    return ['triggers: []', 'conditions: []', 'actions:', '  - delay:', '      seconds: 1', 'mode: single'];
  },
  // Counts one cycle a while after each start, queued with room for `max` runs.
  async 'queued-count'(ctx, p) {
    return [
      'triggers:',
      ...(await stateTrigger(ctx, p.trigger, 'on')),
      'conditions: []',
      'actions:',
      '  - delay:',
      `      seconds: ${seconds(p.seconds, 'The cycle')}`,
      ...(await act(ctx, p.counter, 'increment', '  ')),
      'mode: queued',
      `max: ${seconds(p.max, 'The queue length')}`,
    ];
  },
  // On, and two timers started, when the trigger turns on.
  async 'start-timers'(ctx, p) {
    return [
      'triggers:',
      ...(await stateTrigger(ctx, p.trigger, 'on')),
      'conditions: []',
      'actions:',
      ...(await act(ctx, p.light, 'turn_on', '  ')),
      ...(await act(ctx, p.first, 'start', '  ')),
      ...(await act(ctx, p.second, 'start', '  ')),
      'mode: single',
    ];
  },
  // Off when the timer finishes: the "Timer finished" trigger the docs name.
  async 'timer-finished-off'(ctx, p) {
    const { id } = await entityOf(ctx, p.timer);
    return ['triggers:', '  - trigger: timer.finished', '    target:', `      entity_id: ${id}`, 'conditions: []', 'actions:', ...(await act(ctx, p.device, 'turn_off', '  ')), 'mode: single'];
  },
  // On, and the timer started, as Home Assistant shuts down.
  async 'shutdown-start'(ctx, p) {
    return ['triggers:', '  - trigger: homeassistant', '    event: shutdown', 'conditions: []', 'actions:', ...(await act(ctx, p.device, 'turn_on', '  ')), ...(await act(ctx, p.timer, 'start', '  ')), 'mode: single'];
  },
  // On when the sensor rises above a threshold.
  async above(ctx, p) {
    const { id } = await entityOf(ctx, p.sensor);
    return ['triggers:', '  - trigger: numeric_state', `    entity_id: ${id}`, `    above: ${Number(p.above)}`, 'conditions: []', 'actions:', ...(await act(ctx, p.light, 'turn_on', '  ')), 'mode: single'];
  },
  // On when Home Assistant starts, if the sensor is above a threshold.
  async 'start-if-above'(ctx, p) {
    const { id } = await entityOf(ctx, p.sensor);
    return [
      'triggers:',
      '  - trigger: homeassistant',
      '    event: start',
      'conditions:',
      '  - condition: numeric_state',
      `    entity_id: ${id}`,
      `    above: ${Number(p.above)}`,
      'actions:',
      ...(await act(ctx, p.light, 'turn_on', '  ')),
      'mode: single',
    ];
  },
  // On when Home Assistant starts.
  async start(ctx, p) {
    return ['triggers:', '  - trigger: homeassistant', '    event: start', 'conditions: []', 'actions:', ...(await act(ctx, p.light, 'turn_on', '  ')), 'mode: single'];
  },
  // One trigger and one condition: works in one order only.
  async 'when-if'(ctx, p) {
    const condition = await entityOf(ctx, p.condition);
    return [
      'triggers:',
      ...(await stateTrigger(ctx, p.trigger, 'on')),
      'conditions:',
      '  - condition: state',
      `    entity_id: ${condition.id}`,
      '    state: "on"',
      'actions:',
      ...(await act(ctx, p.light, 'turn_on', '  ')),
      'mode: single',
    ];
  },
  // A trigger for each change and a condition for each situation.
  async 'when-both'(ctx, p) {
    const first = await entityOf(ctx, p.first);
    const second = await entityOf(ctx, p.second);
    return [
      'triggers:',
      ...(await stateTrigger(ctx, p.first, 'on')),
      ...(await stateTrigger(ctx, p.second, 'on')),
      'conditions:',
      '  - condition: state',
      `    entity_id: ${first.id}`,
      '    state: "on"',
      '  - condition: state',
      `    entity_id: ${second.id}`,
      '    state: "on"',
      'actions:',
      ...(await act(ctx, p.light, 'turn_on', '  ')),
      'mode: single',
    ];
  },
  // State changed, from off to on.
  async 'from-off'(ctx, p) {
    const { id } = await entityOf(ctx, p.light);
    return ['triggers:', '  - trigger: state', `    entity_id: ${id}`, '    from: "off"', '    to: "on"', 'conditions: []', 'actions:', ...(await act(ctx, p.marker, 'turn_on', '  ')), 'mode: single'];
  },
  // State changed, to on, from anything.
  async 'to-on'(ctx, p) {
    const { id } = await entityOf(ctx, p.light);
    return ['triggers:', '  - trigger: state', `    entity_id: ${id}`, '    to: "on"', 'conditions: []', 'actions:', ...(await act(ctx, p.marker, 'turn_on', '  ')), 'mode: single'];
  },
  // The purpose-made "Light turned on" trigger.
  async 'turned-on'(ctx, p) {
    const { id } = await entityOf(ctx, p.light);
    return ['triggers:', '  - trigger: light.turned_on', '    target:', `      entity_id: ${id}`, 'conditions: []', 'actions:', ...(await act(ctx, p.marker, 'turn_on', '  ')), 'mode: single'];
  },
  // Two triggers with IDs, and a branch per ID ("Triggered by" conditions).
  async 'trigger-ids'(ctx, p) {
    const branch = async (id: string, mark: string) => ['      - conditions:', '          - condition: trigger', '            id:', `              - ${quoted(id)}`, '        sequence:', ...(await act(ctx, mark, 'turn_on', '          '))];
    return [
      'triggers:',
      ...(await stateTrigger(ctx, p.first, 'on', [`    id: ${quoted(p.firstId)}`])),
      ...(await stateTrigger(ctx, p.second, 'on', [`    id: ${quoted(p.secondId)}`])),
      'conditions: []',
      'actions:',
      '  - choose:',
      ...(await branch(p.firstId, p.firstMark)),
      ...(await branch(p.secondId, p.secondMark)),
      'mode: single',
    ];
  },
  // "Light turned on" over three lights, with Trigger when First / Each.
  async 'lights-turned-on'(ctx, p) {
    return [
      'triggers:',
      '  - trigger: light.turned_on',
      '    target:',
      `      entity_id: ${await idList(ctx, [p.first, p.second, p.third])}`,
      '    options:',
      `      behavior: ${p.behavior}`,
      'conditions: []',
      'actions:',
      ...(await act(ctx, p.counter, 'increment', '  ')),
      // Every start is counted: three lights at once must not be dropped as
      // "already running".
      'mode: queued',
    ];
  },
  // Counts when the check is switched on, if all three lights are off.
  async 'all-lights-off'(ctx, p) {
    return [
      'triggers:',
      ...(await stateTrigger(ctx, p.trigger, 'on')),
      'conditions:',
      '  - condition: light.is_off',
      '    target:',
      `      entity_id: ${await idList(ctx, [p.first, p.second, p.third])}`,
      '    options:',
      '      behavior: all',
      'actions:',
      ...(await act(ctx, p.counter, 'increment', '  ')),
      'mode: single',
    ];
  },
};

/** The scripts a step can ask for, by shape: the YAML after `alias:`. */
const SCRIPTS: Record<string, (ctx: VerbContext, p: Params) => Promise<string[]>> = {
  async 'wait-trigger'(ctx, p) {
    const { id } = await entityOf(ctx, p.motion);
    return [
      'sequence:',
      ...(await act(ctx, p.first, 'turn_on', '  ')),
      '  - wait_for_trigger:',
      '      - trigger: state',
      `        entity_id: ${id}`,
      '        to: "off"',
      ...(await act(ctx, p.second, 'turn_on', '  ')),
      'mode: single',
    ];
  },
  async 'wait-template'(ctx, p) {
    const { id } = await entityOf(ctx, p.motion);
    return ['sequence:', `  - wait_template: "{{ is_state('${id}', 'off') }}"`, ...(await act(ctx, p.light, 'turn_on', '  ')), 'mode: single'];
  },
};

function shapeParams(body: Record<string, unknown> | undefined): Params {
  const params: Params = {};
  for (const [key, value] of Object.entries(body ?? {})) if (typeof value === 'string') params[key] = value;
  return params;
}

/** The automation editor showing YAML: switch to it unless it already is. */
async function automationYamlEditor(ctx: VerbContext) {
  const yaml = target('.cm-content', { within: 'ha-code-editor' });
  const { shown } = await read<{ shown: boolean }>(
    ctx,
    `(ha) => ({ shown: ha.deepAll('ha-code-editor', ha.deepAll('${AUTOMATION_EDITOR}')[0] || document).some(ha.visible) })`,
    'Look for the YAML editor',
  );
  if (!shown) {
    await editorMenu(ctx, AUTOMATION_EDITOR, 'toggle_yaml_mode', 'Choose Edit in YAML');
    await waitFor(ctx, yaml, 'Wait for the YAML editor');
  }
}

async function openAutomation(ctx: VerbContext, base: string): Promise<Made> {
  const found = made(ctx, 'automation', base);
  await goto(ctx, `/config/automation/edit/${String(found.id)}`, `Open ${found.name}`);
  await waitFor(ctx, target(EDITOR_MENU, { within: AUTOMATION_EDITOR }), 'Wait for the automation editor', 20_000);
  return found;
}

/** Press Save on an editor with changes; true once it has nothing left to save. */
async function saveEditor(ctx: VerbContext, editor: string): Promise<{ hadChanges: boolean; saved: boolean }> {
  const hadChanges = await appears(ctx, target(`${SAVE_BUTTON}.dirty`, { within: editor }), 'Check the editor has unsaved changes', 5_000);
  await press(ctx, target(SAVE_BUTTON, { within: editor }), 'Press Save');
  const saved = await appears(ctx, target(`${SAVE_BUTTON}:not(.dirty)`, { within: editor }), 'Wait for the save', 15_000);
  return { hadChanges, saved };
}

/** A new automation from YAML, saved; remembered under `base` with the YAML it was given. */
async function newAutomation(ctx: VerbContext, base: string, lines: string[]): Promise<{ saved: boolean; name: string }> {
  const named = unique(base);
  await goto(ctx, '/config/automation/edit/new', 'Open a new automation');
  await waitFor(ctx, target('ha-button', { text: 'Add trigger', within: AUTOMATION_EDITOR }), 'Wait for the automation editor', 20_000);
  await automationYamlEditor(ctx);
  await pasteYaml(ctx, [`alias: ${quoted(named)}`, 'description: ""', ...lines], `Paste the automation "${named}"`);
  await press(ctx, target(SAVE_BUTTON, { within: AUTOMATION_EDITOR }), 'Press Save');
  const saved = await waitForPath(ctx, SAVED_AUTOMATION, 'Wait for the save', 15_000);
  const { path } = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Read the saved address');
  const id = saved ? (/\/edit\/(\d+)$/.exec(path)?.[1] ?? null) : null;
  remember(ctx, 'automation', base, { name: named, id, previous: null });
  ctx.state.set(`yaml:${base}`, lines);
  return { saved: saved && id !== null, name: named };
}

/** Replace a saved automation's YAML (name kept) in its editor, and save. */
async function rewriteAutomation(ctx: VerbContext, base: string, lines: string[], description: string) {
  const found = await openAutomation(ctx, base);
  await automationYamlEditor(ctx);
  await pasteYaml(ctx, [`alias: ${quoted(found.name)}`, `description: ${quoted(description)}`, ...lines], `Paste the changed "${found.name}"`);
  const result = await saveEditor(ctx, AUTOMATION_EDITOR);
  ctx.state.set(`yaml:${base}`, lines);
  return result;
}

function yamlOf(ctx: VerbContext, base: string): string[] {
  const lines = ctx.state.get(`yaml:${base}`) as string[] | undefined;
  if (!lines) throw new Error(`No YAML recorded for the automation "${base}"`);
  return lines;
}

// --- The run picker on an automation's traces --------------------------------

/**
 * The runs the trace page offers, newest first, by what each says happened:
 * "Finished", "Cancelled", "Stopped because only a single execution is
 * allowed", ... (the date and the runtime in brackets left out).
 */
async function runsListed(ctx: VerbContext, base: string): Promise<string[]> {
  const found = made(ctx, 'automation', base);
  await goto(ctx, `/config/automation/trace/${String(found.id)}`, `Open the traces of ${found.name}`);
  // The picker's face: a button showing the run's date.
  const picker = target('ha-button[slot="field"]', { within: 'ha-trace-picker' });
  await waitFor(ctx, picker, 'Wait for the list of runs', 15_000);
  await press(ctx, picker, 'Open the list of runs');
  const listed = await until<{ runs: string[] }>(
    ctx,
    `(ha) => {
      const box = ha.deepAll('ha-picker-combo-box').find(ha.visible);
      const options = box ? ha.deepAll('ha-list-item-option', box).filter(ha.visible) : [];
      const runs = options.map((o) => ha.text(o).replace(/\\s+/g, ' ').trim()
        .replace(/^.*?\\d{1,2}:\\d{2}:\\d{2}(\\s*[AP]M)?\\s*/, '')
        .replace(/\\s*\\(runtime:[^)]*\\)\\s*$/, ''));
      return { done: runs.length > 0, runs };
    }`,
    'Read the runs listed',
    10_000,
  );
  await capture(ctx, `The runs of ${found.name}`);
  return listed.data?.runs ?? [];
}

// --- Verbs -----------------------------------------------------------------

export const verbs = {
  // --- Setting up -----------------------------------------------------------

  // Create helper > Timer: name, duration, and "Restore state and time when
  // Home Assistant starts" ticked or left alone (it starts unticked).
  async haveTimer(ctx: VerbContext, body?: { helper?: string; duration?: string; restore?: string }) {
    const { helper, duration, restore } = need('haveTimer', body, 'helper', 'duration', 'restore');
    const total = durationOf(duration as string);
    const named = unique(helper as string);
    await startHelper(ctx, 'Timer', 'ha-timer-form');
    await type(ctx, await formField(ctx, 'ha-timer-form', 'Name'), named, 'Name the timer');
    const parts = { hours: Math.floor(total / 3600), minutes: Math.floor((total % 3600) / 60), seconds: total % 60 };
    for (const [part, value] of Object.entries(parts)) {
      await type(ctx, target('input', { within: `ha-input[name="${part}"]` }), String(value), `Set ${part} to ${value}`);
    }
    // The duration is taken when a field loses focus.
    await press(ctx, await formField(ctx, 'ha-timer-form', 'Name'), 'Move on from the duration');
    const box = target('ha-checkbox', { textIncludes: 'Restore state and time', within: 'ha-timer-form' });
    if (restore === 'yes') await press(ctx, box, 'Tick Restore state and time when Home Assistant starts');
    const { ticked } = await read<{ ticked: boolean }>(
      ctx,
      `(ha) => { const box = ha.deepAll('ha-checkbox', ha.deepAll('ha-timer-form')[0] || document).find((b) => ha.text(b).includes('Restore state')); return { ticked: !!box && box.checked === true }; }`,
      'Read whether the timer is restored',
    );
    const created = await finishHelper(ctx, helper as string, named, 'timer');
    const { id } = await entityOf(ctx, helper as string);
    const state = await stateNow(ctx, id, `Read ${named}`);
    return { created, restoreAsAsked: ticked === (restore === 'yes'), lasts: String(state.attributes.duration ?? '') };
  },

  // Create helper > Counter: name only; it starts at 0 and counts by 1.
  async haveCounter(ctx: VerbContext, body?: { helper?: string }) {
    const { helper } = need('haveCounter', body, 'helper');
    const named = unique(helper as string);
    await startHelper(ctx, 'Counter', 'ha-counter-form');
    await type(ctx, await formField(ctx, 'ha-counter-form', 'Name'), named, 'Name the counter');
    const created = await finishHelper(ctx, helper as string, named, 'counter');
    ctx.state.set(`counted:${helper as string}`, 0);
    return { created };
  },

  // An automation pasted as YAML into a new automation and saved. `shape`
  // picks which (see AUTOMATIONS); the other fields name what it uses.
  async haveAutomation(ctx: VerbContext, body?: Record<string, unknown>) {
    const params = shapeParams(body);
    const { automation, shape } = need('haveAutomation', params, 'automation', 'shape');
    const build = AUTOMATIONS[shape];
    if (!build) throw new Error(`No automation shape "${shape}"; known: ${Object.keys(AUTOMATIONS).join(', ')}`);
    const lines = await build(ctx, params);
    const { saved, name } = await newAutomation(ctx, automation, lines);
    const entity = saved ? await automationEntity(ctx, automation) : null;
    return { saved: saved && entity !== null, name };
  },

  // A script pasted as YAML into a new script and saved; remembered the way
  // the Scripts steps look scripts up, so "runs the script" finds it.
  async haveScript(ctx: VerbContext, body?: Record<string, unknown>) {
    const params = shapeParams(body);
    const { script, shape } = need('haveScript', params, 'script', 'shape');
    const build = SCRIPTS[shape];
    if (!build) throw new Error(`No script shape "${shape}"; known: ${Object.keys(SCRIPTS).join(', ')}`);
    const lines = await build(ctx, params);
    const named = unique(script);
    await goto(ctx, '/config/script/edit/new', 'Open a new script');
    await waitFor(ctx, target('ha-button', { text: 'Add action', within: SCRIPT_EDITOR }), 'Wait for the script editor', 20_000);
    await editorMenu(ctx, SCRIPT_EDITOR, 'toggle_yaml_mode', 'Choose Edit in YAML');
    await waitFor(ctx, target('.cm-content', { within: 'ha-code-editor' }), 'Wait for the YAML editor');
    await pasteYaml(ctx, [`alias: ${quoted(named)}`, ...lines], `Paste the script "${named}"`);
    await press(ctx, target(SAVE_BUTTON, { within: SCRIPT_EDITOR }), 'Press Save');
    const saved = await waitForPath(ctx, SAVED_SCRIPT, 'Wait for the save', 15_000);
    const { path } = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Read the saved address');
    const id = /\/config\/script\/edit\/([a-z0-9_]+)$/.exec(path)?.[1] ?? null;
    remember(ctx, 'script', script, { name: named, id, previous: null });
    return { saved: saved && id !== null, name: named };
  },

  // --- Switching toggles ----------------------------------------------------

  async flip(ctx: VerbContext, body?: { helper?: string; state?: string }) {
    const { helper, state } = need('flip', body, 'helper', 'state');
    if (state !== 'on' && state !== 'off') throw new Error(`A toggle flips on or off, not "${state}"`);
    await openToggle(ctx, helper as string);
    const { switched } = await switchTo(ctx, helper as string, state);
    return { switched };
  },

  // Off and on again from its dialog. With `automation`, first checks that
  // automation still has a run going (waiting in its delay), so the new start
  // lands mid-run; `gap` is how long after the previous switch-on it came.
  async flipOffAndOn(ctx: VerbContext, body?: { helper?: string; automation?: string }) {
    const { helper } = need('flipOffAndOn', body, 'helper');
    const running = body?.automation ? (await runsInProgress(ctx, body.automation)) > 0 : null;
    await openToggle(ctx, helper as string);
    const off = await switchTo(ctx, helper as string, 'off');
    const on = await switchTo(ctx, helper as string, 'on');
    const all = switchedOn(ctx, helper as string);
    const gap = on.switched && all.length >= 2 ? round1((haTime(all[all.length - 1].ha) - haTime(all[all.length - 2].ha)) / 1000) : null;
    return { switched: off.switched && on.switched, wasRunning: running, gap, gapLongEnough: gap !== null && gap >= MIN_GAP_S };
  },

  // On and off `times` times in a row from its dialog, as fast as the
  // dialog takes it.
  async flipRepeatedly(ctx: VerbContext, body?: { helper?: string; times?: string }) {
    const { helper, times } = need('flipRepeatedly', body, 'helper', 'times');
    const count = seconds(times as string, 'The number of times');
    await openToggle(ctx, helper as string);
    let switched = 0;
    for (let i = 0; i < count; i += 1) {
      const on = await switchTo(ctx, helper as string, 'on');
      const off = await switchTo(ctx, helper as string, 'off');
      if (on.switched && off.switched) switched += 1;
    }
    return { switched, all: switched === count };
  },

  // Every toggle helper this scenario made, off, with one action from the
  // Actions tool (what an owner uses to reset several at once).
  async allTogglesOff(ctx: VerbContext) {
    const helpers = (ctx.state.get('made:helper') ?? {}) as Record<string, Made>;
    const bases = Object.keys(helpers).filter((base) => helpers[base].id === 'input_boolean');
    const ids: string[] = [];
    for (const base of bases) ids.push((await entityOf(ctx, base)).id);
    const ran = await performActionYaml(ctx, ['action: input_boolean.turn_off', 'target:', '  entity_id:', ...ids.map((id) => `    - ${id}`)].join('\n'), 'Turn off every toggle');
    const seen = await observe(ctx, '/api/states', `(states) => ({ done: ${JSON.stringify(ids)}.every((id) => { const s = states.find((x) => x.entity_id === id); return !!s && s.state === 'off'; }) })`, 'Wait for every toggle to be off', 10_000);
    return { ran: ran.ran, allOff: seen.satisfied, count: ids.length };
  },

  // --- Changing automations ---------------------------------------------------

  // Menu > Change mode > the mode > Change mode, then Save.
  async changeMode(ctx: VerbContext, body?: { automation?: string; mode?: string }) {
    const { automation, mode } = need('changeMode', body, 'automation', 'mode');
    const value = (mode as string).toLowerCase();
    if (!['single', 'restart', 'queued', 'parallel'].includes(value)) throw new Error(`Unknown mode "${mode}"`);
    await openAutomation(ctx, automation as string);
    await press(ctx, target(EDITOR_MENU, { within: AUTOMATION_EDITOR }), 'Open the editor menu');
    await press(ctx, target('ha-dropdown-item', { text: 'Change mode' }), 'Choose Change mode');
    const option = target(`ha-radio-option[value="${value}"]`, { within: MODE_DIALOG });
    await waitFor(ctx, option, 'Wait for the modes');
    await press(ctx, option, `Choose ${mode}`);
    await press(ctx, target('ha-button', { text: 'Change mode', within: MODE_DIALOG }), 'Press Change mode');
    const saved = await saveEditor(ctx, AUTOMATION_EDITOR);
    const { id } = await automationEntity(ctx, automation as string);
    const now = await stateWhere(ctx, id, `(s) => !!s && s.attributes.mode === ${JSON.stringify(value)}`, `Wait for Home Assistant to run it in ${mode} mode`, 10_000);
    return { ...saved, modeNow: now.state ? String(now.state.attributes.mode) : null, changed: now.satisfied };
  },

  // Opens the automation, changes only its description in YAML, and saves:
  // what any edit does to a running automation. With `trigger` and
  // `seconds`, also says whether the save landed before that trigger's
  // "for" wait would have ended (`inTime`).
  async editAndSave(ctx: VerbContext, body?: { automation?: string; trigger?: string; seconds?: string }) {
    const { automation } = need('editAndSave', body, 'automation');
    const saved = await rewriteAutomation(ctx, automation as string, yamlOf(ctx, automation as string), `Edited ${new Date().toISOString()}`);
    let inTime: boolean | null = null;
    if (body?.trigger) inTime = Date.now() < lastSwitchedOn(ctx, body.trigger).local + seconds(body.seconds, 'The wait') * 1000;
    return { ...saved, inTime };
  },

  // In YAML, `max_exceeded: silent`: the docs' way to stop the warning a
  // dropped start logs (the Change mode dialog has no such option).
  async silenceDroppedRuns(ctx: VerbContext, body?: { automation?: string }) {
    const { automation } = need('silenceDroppedRuns', body, 'automation');
    const lines = [...yamlOf(ctx, automation as string).filter((l) => !l.startsWith('max_exceeded:')), 'max_exceeded: silent'];
    const saved = await rewriteAutomation(ctx, automation as string, lines, 'Drops extra runs without a warning');
    const { id } = await automationEntity(ctx, automation as string);
    return { ...saved, stillQueued: (await stateNow(ctx, id, 'Read the mode')).attributes.mode === 'queued' };
  },

  // Rewrites the automation as another shape (keeping its name).
  async reshape(ctx: VerbContext, body?: Record<string, unknown>) {
    const params = shapeParams(body);
    const { automation, shape } = need('reshape', params, 'automation', 'shape');
    const build = AUTOMATIONS[shape];
    if (!build) throw new Error(`No automation shape "${shape}"`);
    return rewriteAutomation(ctx, automation, await build(ctx, params), 'Changed');
  },

  // Menu > Disable / Enable in the editor. With `waiting`, first checks the
  // automation still has a run going.
  async setEnabled(ctx: VerbContext, body?: { automation?: string; enabled?: string; waiting?: string }) {
    const { automation, enabled } = need('setEnabled', body, 'automation', 'enabled');
    const wasRunning = body?.waiting === 'yes' ? (await runsInProgress(ctx, automation as string)) > 0 : null;
    const wanted = enabled === 'yes' ? 'on' : 'off';
    await openAutomation(ctx, automation as string);
    await editorMenu(ctx, AUTOMATION_EDITOR, 'disable', wanted === 'on' ? 'Choose Enable' : 'Choose Disable');
    const { id } = await automationEntity(ctx, automation as string);
    const now = await stateWhere(ctx, id, `(s) => !!s && s.state === ${JSON.stringify(wanted)}`, `Wait for the automation to be ${wanted}`, 10_000);
    return { done: now.satisfied, wasRunning };
  },

  // Tools > Actions: "Automation: Turn off" with Stop actions off, the
  // docs' way to turn an automation off and let a run finish.
  async turnOffLettingRunFinish(ctx: VerbContext, body?: { automation?: string }) {
    const { automation } = need('turnOffLettingRunFinish', body, 'automation');
    const wasRunning = (await runsInProgress(ctx, automation as string)) > 0;
    const { id } = await automationEntity(ctx, automation as string);
    const ran = await performActionYaml(ctx, ['action: automation.turn_off', 'target:', `  entity_id: ${id}`, 'data:', '  stop_actions: false'].join('\n'), 'Turn the automation off, letting running actions finish');
    const now = await stateWhere(ctx, id, '(s) => !!s && s.state === "off"', 'Wait for the automation to be off', 10_000);
    return { ran: ran.ran, off: now.satisfied, wasRunning };
  },

  // --- Testing automations by hand ------------------------------------------

  // The editor's Menu > Run actions: runs the actions, skipping triggers and conditions.
  async runActions(ctx: VerbContext, body?: { automation?: string }) {
    const { automation } = need('runActions', body, 'automation');
    const before = await runsListedCount(ctx, automation as string);
    await openAutomation(ctx, automation as string);
    await editorMenu(ctx, AUTOMATION_EDITOR, 'run', 'Choose Run actions');
    return { ran: await newRunTraced(ctx, automation as string, before) };
  },

  // Tools > Actions: "Automation: Trigger" with Skip conditions off.
  async triggerFromActions(ctx: VerbContext, body?: { automation?: string }) {
    const { automation } = need('triggerFromActions', body, 'automation');
    const before = await runsListedCount(ctx, automation as string);
    const { id } = await automationEntity(ctx, automation as string);
    const ran = await performActionYaml(ctx, ['action: automation.trigger', 'target:', `  entity_id: ${id}`, 'data:', '  skip_condition: false'].join('\n'), 'Trigger the automation without skipping its conditions');
    return { ran: ran.ran && (await newRunTraced(ctx, automation as string, before)) };
  },

  // Tools > States > Set state: changes only Home Assistant's record of the
  // entity, which is how the docs say to simulate a trigger. The state it
  // had first is kept so the scenario can put a shared demo device back.
  async setStateInTools(ctx: VerbContext, body?: { entity?: string; state?: string }) {
    const { entity } = need('setStateInTools', body, 'entity', 'state');
    const { id, name } = await entityOf(ctx, entity as string);
    const before = await stateNow(ctx, id, `Read ${name}`);
    const kept = ctx.state.get(`stateBefore:${entity as string}`) as string | undefined;
    if (kept === undefined) ctx.state.set(`stateBefore:${entity as string}`, before.state);
    if (body?.state === 'what it was' && kept === undefined) throw new Error(`"${entity as string}" was not set from the States tool earlier in this scenario`);
    const state = body?.state === 'what it was' ? (kept as string) : String(body?.state);
    // Found by its entity id: the list's second line shows a device entity's
    // own name ("Battery"), not the friendly name the owner knows it by.
    await goto(ctx, '/config/tools/state', 'Open Tools > States');
    const filter = target('ha-input-search[slot="filter-entities"]');
    await waitFor(ctx, filter, 'Wait for the entity filter', 20_000);
    await type(ctx, filter, id, `Filter for ${name}`);
    await press(ctx, target('a', { text: id, within: 'tools-state-renderer' }), `Pick ${name} to set its state`);
    const field = target('input', { within: 'ha-input.state-input' });
    await waitFor(ctx, field, 'Wait for the state field');
    await type(ctx, field, state, `Enter the state ${state}`);
    await press(ctx, target('ha-button', { text: 'Set state', within: 'tools-state' }), 'Press Set state');
    const now = await stateWhere(ctx, id, `(s) => !!s && s.state === ${JSON.stringify(state)}`, `Wait for Home Assistant to report ${name} as ${state}`, 10_000);
    await capture(ctx, `${name} set to ${state}`);
    if (now.satisfied && now.state && state === 'on' && now.state.last_changed !== before.last_changed) noteSwitchedOn(ctx, entity as string, now.state.last_changed);
    return { set: now.satisfied };
  },

  // Real commands through Tools > Actions: off, then on, each waited for.
  async lightOffAndOn(ctx: VerbContext, body?: { light?: string }) {
    const { light } = need('lightOffAndOn', body, 'light');
    const off = await commandLights(ctx, [light as string], 'off');
    const on = await commandLights(ctx, [light as string], 'on');
    return { done: off && on };
  },

  // Real commands through Tools > Actions, one light after another; the
  // state each had before this scenario first touched it is kept.
  async commandLights(ctx: VerbContext, body?: { first?: string; second?: string; third?: string; state?: string; one?: string }) {
    const { first, state } = need('commandLights', body, 'first', 'state');
    const lights = [first, body?.second, body?.third].filter((l): l is string => !!l);
    if (state !== 'on' && state !== 'off') throw new Error(`A light turns on or off, not "${state}"`);
    let done = true;
    for (const light of lights) done = (await commandLights(ctx, [light], state)) && done;
    return { done };
  },

  // Puts each named light back to the state it had before this scenario
  // first changed it (shared demo devices; the next scenario starts from it).
  async lightsBack(ctx: VerbContext, body?: { first?: string; second?: string; third?: string }) {
    const { first } = need('lightsBack', body, 'first');
    const lights = [first, body?.second, body?.third].filter((l): l is string => !!l);
    let done = true;
    for (const light of lights) {
      const before = ctx.state.get(`lightBefore:${light}`) as string | undefined;
      const wanted = before === 'on' ? 'on' : 'off';
      const { id } = await entityOf(ctx, light);
      // A state set in the States tool is only HA's record: a command makes
      // the device itself write its real state again.
      const ran = await performActionYaml(ctx, [`action: light.turn_${wanted === 'on' ? 'off' : 'on'}`, 'target:', `  entity_id: ${id}`].join('\n'), `Nudge ${light}`);
      const back = await performActionYaml(ctx, [`action: light.turn_${wanted}`, 'target:', `  entity_id: ${id}`].join('\n'), `Put ${light} back ${wanted}`);
      const now = await stateWhere(ctx, id, `(s) => !!s && s.state === ${JSON.stringify(wanted)}`, `Wait for ${light} to be ${wanted}`, 10_000);
      done = done && ran.ran && back.ran && now.satisfied;
    }
    return { done };
  },

  // From the timer's own dialog: Start, then Pause. Notes the time it has left.
  async startAndPauseTimer(ctx: VerbContext, body?: { timer?: string }) {
    const { timer } = need('startAndPauseTimer', body, 'timer');
    const { id, name } = await entityOf(ctx, timer as string);
    const start = target('ha-button', { text: 'Start', within: MORE_INFO });
    await openEntity(ctx, id, start, `Open ${name}`);
    await press(ctx, start, `Start ${name}`);
    const pause = target('ha-button', { text: 'Pause', within: MORE_INFO });
    await waitFor(ctx, pause, 'Wait for the timer to run');
    await press(ctx, pause, `Pause ${name}`);
    const paused = await stateWhere(ctx, id, '(s) => !!s && s.state === "paused"', `Wait for ${name} to be paused`, 10_000);
    const remaining = paused.state ? String(paused.state.attributes.remaining ?? '') : '';
    ctx.state.set(`remaining:${timer as string}`, remaining);
    return { paused: paused.satisfied, remaining };
  },

  // --- The Template tool ----------------------------------------------------

  // Types one of the templates the docs discuss into Tools > Template.
  async writeTemplate(ctx: VerbContext, body?: { kind?: string; entity?: string }) {
    const { kind } = need('writeTemplate', body, 'kind');
    const id = body?.entity ? (await entityOf(ctx, body.entity)).id : '';
    const templates: Record<string, string> = {
      'compare-text': `{{ states('${id}') > 20 }}`,
      'compare-float-0': `{{ states('${id}') | float(0) > 20 }}`,
      'compare-float': `{{ states('${id}') | float > 20 }}`,
      // The battery tutorial's list of low batteries, as the docs give it.
      'low-batteries': [
        '{% set low = namespace(batteries=[]) %}',
        '{% for sensor in states.sensor',
        "  | selectattr('attributes.device_class', 'eq', 'battery')",
        "  | rejectattr('state', 'in', ['unknown', 'unavailable']) %}",
        '  {% if sensor.state | float(100) < 20 %}',
        '    {% set device = device_name(sensor.entity_id) or sensor.name %}',
        '    {% set low.batteries = low.batteries + [device] %}',
        '  {% endif %}',
        '{% endfor %}',
        '{{ low.batteries }}',
      ].join('\n'),
    };
    const template = templates[kind as string];
    if (!template) throw new Error(`No template "${kind}"; known: ${Object.keys(templates).join(', ')}`);
    await goto(ctx, '/config/tools/template', 'Open Tools > Template');
    const editor = target('.cm-content', { within: '.edit-pane' });
    await waitFor(ctx, editor, 'Wait for the template editor', 20_000);
    await press(ctx, editor, 'Click into the template editor');
    await pasteYaml(ctx, [template], 'Write the template', '.edit-pane');
    ctx.state.set('templateKind', kind as string);
    return { written: true };
  },

  // What the result pane shows: the rendered result, or the error HA shows
  // in its place. Waited for until one of them settles on `expect`.
  async templateOutcome(ctx: VerbContext, body?: { expect?: string; kind?: string }) {
    const { expect, kind } = need('templateOutcome', body, 'expect', 'kind');
    const watch = await until<{ result: string | null; error: string | null }>(
      ctx,
      `(ha) => {
        const tool = ha.deepAll('tools-template')[0];
        const pane = tool ? ha.deepAll('.render-pane', tool)[0] : null;
        const pre = pane ? ha.deepAll('pre.rendered', pane).filter(ha.visible)[0] : null;
        const alert = pane ? ha.deepAll('ha-alert', pane).filter((a) => ha.visible(a) && a.getAttribute('alert-type') === 'error')[0] : null;
        const result = pre ? ha.text(pre).trim() : null;
        const error = alert ? ha.text(alert).replace(/\\s+/g, ' ').trim() : null;
        const want = ${JSON.stringify(expect)};
        const kind = ${JSON.stringify(kind)};
        const done = kind === 'error' ? !!error && error.includes(want)
          : kind === 'includes' ? !error && result !== null && result.includes(want)
          : kind === 'excludes' ? !error && result !== null && result.startsWith('[') && !result.includes(want)
          : result === want && !error;
        return { done, result, error };
      }`,
      `Wait for the template to show ${kind === 'error' ? 'the error' : `a result that ${kind === 'result' ? 'is' : kind === 'includes' ? 'includes' : 'leaves out'}`} "${expect}"`,
      15_000,
    );
    await capture(ctx, 'The template result');
    return { matches: watch.satisfied, result: watch.data?.result ?? null, error: watch.data?.error ?? null };
  },

  // --- What happened, read back -----------------------------------------------

  // The toggle stays in `state` for the whole window: `seconds` from now, or,
  // with `trigger`, until that many seconds after it last switched on.
  async staysFor(ctx: VerbContext, body?: { helper?: string; state?: string; seconds?: string; trigger?: string }) {
    const { helper, state } = need('staysFor', body, 'helper', 'state');
    const window = seconds(body?.seconds, 'The window') * 1000;
    const endsAt = body?.trigger ? lastSwitchedOn(ctx, body.trigger).local + window : Date.now() + window;
    const { id, name } = await entityOf(ctx, helper as string);
    const watch = await stateWhere(ctx, id, `(s) => !s || s.state !== ${JSON.stringify(state)}`, `Watch ${name} stay ${state as string}`, Math.max(500, endsAt - Date.now()));
    return { stayed: watch.reachable && !watch.satisfied && watch.state?.state === state, now: watch.state?.state ?? null };
  },

  // The toggle changes to `state` about `seconds` after the trigger switched
  // on: the last time, or with which=previous the time before (and then the
  // last switch-on must have landed before the change, mid-run). Read on HA's
  // clock. `notOnEarlierSchedule`: it did not change on the schedule of the
  // switch-on before the one chosen.
  async turnsAfter(ctx: VerbContext, body?: { helper?: string; state?: string; seconds?: string; trigger?: string; which?: string }) {
    const { helper, state, trigger } = need('turnsAfter', body, 'helper', 'state', 'trigger');
    const due = seconds(body?.seconds, 'The delay');
    const back = body?.which === 'previous' ? 1 : 0;
    const chosen = lastSwitchedOn(ctx, trigger as string, back);
    const others = switchedOn(ctx, trigger as string);
    const earlier = others[others.length - 2 - back] ?? null;
    const later = back === 1 ? others[others.length - 1] : null;
    const { id, name } = await entityOf(ctx, helper as string);
    const after = haTime(chosen.ha);
    const watch = await stateWhere(
      ctx,
      id,
      `(s) => !!s && s.state === ${JSON.stringify(state)} && Date.parse(s.last_changed.replace(/(\\.\\d{3})\\d+/, '$1')) > ${after}`,
      `Wait for ${name} to turn ${state as string}`,
      Math.max(5_000, chosen.local + (due + 20) * 1000 - Date.now()),
    );
    if (!watch.satisfied || !watch.state) return { changed: false, secondsAfter: null, onSchedule: false, notOnEarlierSchedule: false, laterLandedMidRun: false };
    const changedAt = haTime(watch.state.last_changed);
    const secondsAfter = round1((changedAt - after) / 1000);
    return {
      changed: true,
      secondsAfter,
      onSchedule: secondsAfter >= due - EARLY_TOLERANCE_S && secondsAfter <= due + LATE_TOLERANCE_S,
      notOnEarlierSchedule: earlier === null || (changedAt - haTime(earlier.ha)) / 1000 > due + LATE_TOLERANCE_S,
      laterLandedMidRun: later === null || (haTime(later.ha) > after + MIN_GAP_S * 1000 && haTime(later.ha) < changedAt),
    };
  },

  // The runs the trace page lists, newest first, the latest `count` of them.
  async latestRuns(ctx: VerbContext, body?: { automation?: string; count?: string; expected?: string }) {
    const { automation } = need('latestRuns', body, 'automation');
    const runs = await runsListed(ctx, automation as string);
    const count = Number(body?.count ?? '2');
    const latest = runs.slice(0, count).join(', ');
    return { latest, all: runs.join(', '), matches: body?.expected !== undefined && latest === body.expected };
  },

  // The latest run's graph: which trigger started it and which "Triggered
  // by" branch it took, from the labels the trace draws ("..., executed").
  async latestRunGraph(ctx: VerbContext, body?: { automation?: string; triggerId?: string }) {
    const { automation } = need('latestRunGraph', body, 'automation');
    const found = made(ctx, 'automation', automation as string);
    await goto(ctx, `/config/automation/trace/${String(found.id)}`, `Open the latest run of ${found.name}`);
    await waitFor(ctx, target('hat-graph-node', { within: 'ha-automation-trace' }), 'Wait for the run', 15_000);
    const { labels, config } = await read<{ labels: string[]; config: string }>(
      ctx,
      `(ha) => {
        const trace = ha.deepAll('ha-automation-trace')[0] || document;
        const labels = ha.deepAll('hat-graph-node', trace).map((n) => n.getAttribute('aria-label') || '').filter(Boolean);
        const editor = ha.deepAll('ha-code-editor', trace).find(ha.visible);
        return { labels, config: editor && typeof editor.value === 'string' ? editor.value : '' };
      }`,
      'Read the steps of the run',
    );
    // The step shown first is the trigger that started the run, with its config.
    const shownTriggerId = /^id:\s*(.+)$/m.exec(config)?.[1]?.trim().replace(/^['"]|['"]$/g, '') ?? null;
    const triggers = labels.filter((l) => l.startsWith('State changed'));
    const branches = labels.filter((l) => l.startsWith('If triggered by'));
    return {
      drawn: labels.join(' | '),
      startedByTrigger: triggers.some((l) => l.endsWith(', executed')),
      firstTriggerStarted: triggers[0]?.endsWith(', executed') === true && triggers.slice(1).every((l) => l.endsWith('not executed')),
      branchTaken: branches.some((l) => l.endsWith(', executed')),
      firstBranchTaken: branches[0]?.endsWith(', executed') === true && branches.slice(1).every((l) => l.endsWith('not executed')),
      shownTriggerId,
      showsTriggerId: body?.triggerId !== undefined && shownTriggerId === body.triggerId,
    };
  },

  // Whether the automation has a run going right now.
  async runInProgress(ctx: VerbContext, body?: { automation?: string }) {
    const { automation } = need('runInProgress', body, 'automation');
    return { running: (await runsInProgress(ctx, automation as string)) > 0 };
  },

  // Settings > System > Logs: the entry for this automation's dropped start
  // ("<name>: Maximum number of runs exceeded"), as the condensed list shows
  // it. `remember` keeps its text; `unchanged` compares with that text (a new
  // warning would move its time and count).
  async droppedRunLogged(ctx: VerbContext, body?: { automation?: string; compare?: string }) {
    const { automation } = need('droppedRunLogged', body, 'automation');
    const { name } = made(ctx, 'automation', automation as string);
    const message = `${name}: Maximum number of runs exceeded`;
    await goto(ctx, '/config/logs', 'Open Settings > System > Logs');
    await waitFor(ctx, target('system-log-card', { within: 'ha-config-logs' }), 'Wait for the logs', 20_000);
    const watch = await until<{ entry: string | null }>(
      ctx,
      `(ha) => {
        const card = ha.deepAll('system-log-card')[0];
        const items = card ? ha.deepAll('ha-list-item', card).filter(ha.visible).map((i) => ha.text(i).replace(/\\s+/g, ' ').trim()) : [];
        const entry = items.find((t) => t.includes(${JSON.stringify(message)})) || null;
        return { done: !!entry, entry };
      }`,
      `Look for "${message}"`,
      15_000,
    );
    await capture(ctx, 'The logs');
    const entry = watch.data?.entry ?? null;
    const before = ctx.state.get(`logEntry:${automation as string}`) as string | undefined;
    if (body?.compare !== 'yes') ctx.state.set(`logEntry:${automation as string}`, entry ?? '');
    return { listed: entry !== null, entry, unchanged: before !== undefined && entry === before };
  },

  // A counter goes up by `by` in this round, each step `seconds` after the
  // one before (runs taking turns), and then no further for a whole extra
  // run's time. Times are HA's own (the counter's last_changed).
  async countsInTurn(ctx: VerbContext, body?: { counter?: string; by?: string; seconds?: string }) {
    const { counter } = need('countsInTurn', body, 'counter', 'by', 'seconds');
    const by = seconds(body?.by, 'The count');
    const each = seconds(body?.seconds, 'The run time');
    const base = Number(ctx.state.get(`counted:${counter as string}`) ?? 0);
    const { id, name } = await entityOf(ctx, counter as string);
    const times: number[] = [];
    for (let step = 1; step <= by; step += 1) {
      const seen = await stateWhere(ctx, id, `(s) => !!s && Number(s.state) >= ${base + step}`, `Wait for ${name} to reach ${base + step}`, (each + 15) * 1000);
      if (!seen.satisfied || !seen.state) return { counted: false, value: seen.state ? Number(seen.state.state) : null, inTurn: false, noMore: false, gaps: '' };
      times.push(haTime(seen.state.last_changed));
    }
    // One more run would have counted `each` seconds after the last.
    const extra = await stateWhere(ctx, id, `(s) => !s || Number(s.state) > ${base + by}`, `Watch ${name} count no further`, (each + 3) * 1000);
    ctx.state.set(`counted:${counter as string}`, base + by);
    const gaps = times.slice(1).map((t, i) => round1((t - times[i]) / 1000));
    return {
      counted: true,
      value: extra.state ? Number(extra.state.state) : null,
      inTurn: gaps.every((g) => g >= each - EARLY_TOLERANCE_S && g <= each + LATE_TOLERANCE_S),
      noMore: extra.reachable && !extra.satisfied,
      gaps: gaps.join(', '),
    };
  },

  // Before a restart: each named timer is counting down. Notes when each
  // will finish, by HA's own record.
  async timersCounting(ctx: VerbContext, body?: { first?: string; second?: string }) {
    const { first } = need('timersCounting', body, 'first');
    const timers = [first, body?.second].filter((t): t is string => !!t);
    let all = true;
    for (const timer of timers) {
      const { id, name } = await entityOf(ctx, timer);
      const seen = await stateWhere(ctx, id, '(s) => !!s && s.state === "active" && !!s.attributes.finishes_at', `Wait for ${name} to count down`, 10_000);
      if (seen.satisfied && seen.state) ctx.state.set(`finishesAt:${timer}`, String(seen.state.attributes.finishes_at));
      all = all && seen.satisfied;
    }
    return { counting: all };
  },

  // After a restart: a timer's state against what it was before.
  async timerAfterRestart(ctx: VerbContext, body?: { timer?: string; expect?: string }) {
    const { timer, expect } = need('timerAfterRestart', body, 'timer', 'expect');
    const { id, name } = await entityOf(ctx, timer as string);
    const state = await stateNow(ctx, id, `Read ${name}`);
    const attrs = state.attributes;
    if (expect === 'counting') {
      const before = ctx.state.get(`finishesAt:${timer as string}`) as string | undefined;
      const same = !!before && typeof attrs.finishes_at === 'string' && Math.abs(haTime(attrs.finishes_at) - haTime(before)) <= 1_500;
      return { state: state.state, matches: state.state === 'active' && same, finishesAt: String(attrs.finishes_at ?? '') };
    }
    if (expect === 'paused') {
      const before = ctx.state.get(`remaining:${timer as string}`) as string | undefined;
      return { state: state.state, matches: state.state === 'paused' && !!before && attrs.remaining === before, remaining: String(attrs.remaining ?? '') };
    }
    return { state: state.state, matches: state.state === expect };
  },

  // A timer started as Home Assistant shut down ran out before HA was back:
  // the shutdown automation's last start (restored with it) plus the timer's
  // duration is earlier than when the "finished" automation was set up again
  // at startup, and that automation never ran.
  async ranOutWhileDown(ctx: VerbContext, body?: { timer?: string; starter?: string; finisher?: string }) {
    const { timer, starter, finisher } = need('ranOutWhileDown', body, 'timer', 'starter', 'finisher');
    const timerState = await stateNow(ctx, (await entityOf(ctx, timer as string)).id, 'Read the timer');
    const started = await stateNow(ctx, (await automationEntity(ctx, starter as string)).id, 'Read the shutdown automation');
    const finished = await stateNow(ctx, (await automationEntity(ctx, finisher as string)).id, 'Read the timer-finished automation');
    const startedAt = typeof started.attributes.last_triggered === 'string' ? haTime(started.attributes.last_triggered) : null;
    const duration = /^(\d+):(\d{2}):(\d{2})$/.exec(String(timerState.attributes.duration ?? ''));
    const lasts = duration ? Number(duration[1]) * 3600 + Number(duration[2]) * 60 + Number(duration[3]) : null;
    const ranOutAt = startedAt !== null && lasts !== null ? startedAt + lasts * 1000 : null;
    // The automation entity is written anew as Home Assistant sets it up.
    const backAt = haTime(finished.last_changed);
    return {
      idle: timerState.state === 'idle',
      startedAtShutdown: startedAt !== null,
      ranOutBeforeBack: ranOutAt !== null && ranOutAt < backAt,
      secondsBeforeBack: ranOutAt !== null ? round1((backAt - ranOutAt) / 1000) : null,
      finisherNeverRan: !finished.attributes.last_triggered,
    };
  },

  // The toggle turns off when the timer finishes, after a restart: its
  // change lands at the timer's recorded finish time.
  async offWhenTimerFinishes(ctx: VerbContext, body?: { helper?: string; timer?: string; finisher?: string }) {
    const { helper, timer, finisher } = need('offWhenTimerFinishes', body, 'helper', 'timer', 'finisher');
    const finishesAt = ctx.state.get(`finishesAt:${timer as string}`) as string | undefined;
    if (!finishesAt) throw new Error(`No finish time was noted for "${timer as string}": a step must check it is counting down first`);
    const due = haTime(finishesAt);
    const { id, name } = await entityOf(ctx, helper as string);
    const finished = await stateNow(ctx, (await automationEntity(ctx, finisher as string)).id, 'Read when the automation was set up');
    // HA's clock and this host's agree to well under a second; the window
    // runs to 20 s past the finish time whatever the offset.
    const watch = await stateWhere(ctx, id, '(s) => !!s && s.state === "off"', `Wait for ${name} to turn off`, Math.max(10_000, due - Date.now() + 20_000));
    if (!watch.satisfied || !watch.state) return { off: false, onTime: false, afterRestart: false, secondsLate: null };
    const offAt = haTime(watch.state.last_changed);
    return {
      off: true,
      onTime: Math.abs(offAt - due) <= TIMER_TOLERANCE_S * 1000,
      afterRestart: offAt > haTime(finished.last_changed),
      secondsLate: round1((offAt - due) / 1000),
    };
  },
};

/** How many runs the automation's traces list now (0 when it has none). */
async function runsListedCount(ctx: VerbContext, base: string): Promise<number> {
  const found = made(ctx, 'automation', base);
  await goto(ctx, `/config/automation/trace/${String(found.id)}`, `Open the traces of ${found.name}`);
  const page = await until<{ none: boolean; picker: boolean }>(
    ctx,
    `(ha) => {
      const trace = ha.deepAll('ha-automation-trace')[0];
      const picker = !!trace && ha.deepAll('ha-button[slot="field"]', ha.deepAll('ha-trace-picker', trace)[0] || trace).some(ha.visible);
      // A host's innerText leaves out its shadow tree: look at the drawn leaves.
      const none = !!trace && ha.deepAll('*', trace).some((el) => el.children.length === 0 && ha.visible(el) && (el.textContent || '').includes('No traces found'));
      return { done: picker || none, picker, none };
    }`,
    'Wait for the traces',
    15_000,
  );
  if (page.data?.none) return 0;
  return (await runsListed(ctx, base)).length;
}

/** A run more than `before` shows up in the automation's traces. */
async function newRunTraced(ctx: VerbContext, base: string, before: number): Promise<boolean> {
  const { id } = await automationEntity(ctx, base);
  // The run itself is instant; its trace is listed once it finished.
  await stateWhere(ctx, id, '(s) => !!s && Number(s.attributes.current || 0) === 0', 'Wait for the run to finish', 10_000);
  return (await runsListedCount(ctx, base)) > before;
}

/** Turn lights on or off with real commands from Tools > Actions; note each one's first known state. */
async function commandLights(ctx: VerbContext, lights: string[], state: 'on' | 'off'): Promise<boolean> {
  let done = true;
  for (const light of lights) {
    const { id } = await entityOf(ctx, light);
    if (ctx.state.get(`lightBefore:${light}`) === undefined) ctx.state.set(`lightBefore:${light}`, (await stateNow(ctx, id, `Read ${light}`)).state);
    const ran = await performActionYaml(ctx, [`action: light.turn_${state}`, 'target:', `  entity_id: ${id}`].join('\n'), `Turn ${light} ${state}`);
    const now = await stateWhere(ctx, id, `(s) => !!s && s.state === ${JSON.stringify(state)}`, `Wait for ${light} to be ${state}`, 10_000);
    done = done && ran.ran && now.satisfied;
  }
  return done;
}

export const verbsMeta = {
  haveTimer: { title: 'Create a timer helper' },
  haveCounter: { title: 'Create a counter helper' },
  haveAutomation: { title: 'Create an automation from YAML' },
  haveScript: { title: 'Create a script from YAML' },
  flip: { title: 'Switch a toggle' },
  flipOffAndOn: { title: 'Switch a toggle off and on again' },
  flipRepeatedly: { title: 'Switch a toggle on and off repeatedly' },
  allTogglesOff: { title: 'Switch off every toggle the scenario made' },
  changeMode: { title: "Change an automation's mode" },
  editAndSave: { title: 'Edit and save an automation' },
  silenceDroppedRuns: { title: 'Silence the dropped-run warning' },
  reshape: { title: 'Rewrite an automation' },
  setEnabled: { title: 'Disable or enable an automation' },
  turnOffLettingRunFinish: { title: 'Turn an automation off, letting its run finish' },
  runActions: { title: "Run an automation's actions" },
  triggerFromActions: { title: 'Trigger an automation from the Actions tool' },
  setStateInTools: { title: 'Set a state from the States tool' },
  lightOffAndOn: { title: 'Turn a light off and on with real commands' },
  commandLights: { title: 'Turn lights on or off with real commands' },
  lightsBack: { title: 'Put lights back the way they were' },
  startAndPauseTimer: { title: 'Start and pause a timer' },
  writeTemplate: { title: 'Write a template' },
  templateOutcome: { title: "Read a template's outcome" },
  staysFor: { title: 'Watch a toggle stay as it is' },
  turnsAfter: { title: 'Check when a toggle changed' },
  latestRuns: { title: "Read an automation's latest runs" },
  latestRunGraph: { title: "Read the latest run's graph" },
  runInProgress: { title: 'Check whether an automation is running' },
  droppedRunLogged: { title: 'Find the dropped-run warning in the logs' },
  countsInTurn: { title: 'Watch a counter count in turn' },
  timersCounting: { title: 'Check timers are counting down' },
  timerAfterRestart: { title: 'Check a timer after a restart' },
  ranOutWhileDown: { title: 'Check a timer ran out while Home Assistant was down' },
  offWhenTimerFinishes: { title: 'Check a toggle turns off when its timer finishes' },
};
