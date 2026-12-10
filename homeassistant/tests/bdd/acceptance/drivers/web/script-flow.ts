import type { JsonObject, VerbContext } from '@sageox/attest';

import { appears, editorMenu, pasteYaml, SAVE_BUTTON } from './scripts.js';
import { capture, goto, observe, press, read, target, until, waitFor, waitForPath } from './home.js';
import { TEXT, createAutomationFromYaml, performAction, unique } from './settings.js';

// How scripts, automations and scenes hand work to each other, and what
// Home Assistant does when a call goes wrong. Every item a scenario creates
// carries a per-run tag, so a leftover on the shared `ready` instance never
// satisfies a check. Devices are put in their starting state by the
// scenario itself, through Settings > Tools > Actions (a slider click cannot
// land on an exact brightness).

const AUTOMATION_EDITOR = 'ha-automation-editor';
const SCRIPT_EDITOR = 'ha-script-editor';
const SAVED_SCRIPT = '/config/script/edit/(?!new$)[a-z0-9_]+$';

// What a scenario made, by the name its feature gave it.
interface Made extends JsonObject {
  name: string;
  id: string;
  entity: string;
}

function remember(ctx: VerbContext, kind: string, base: string, made: Made): void {
  ctx.state.set(`${kind}:${base}`, made);
}

function made(ctx: VerbContext, kind: string, base: string): Made {
  const found = ctx.state.get(`${kind}:${base}`) as Made | undefined;
  if (!found) throw new Error(`No ${kind} "${base}" was made in this scenario: an earlier step must create it`);
  return found;
}

function need(verb: string, body: Record<string, unknown> | undefined, ...keys: string[]): Record<string, string> {
  for (const key of keys) {
    if (body?.[key] === undefined || body[key] === '') throw new Error(`${verb} needs ${keys.join(', ')}`);
  }
  return body as Record<string, string>;
}

// --- Reading what Home Assistant reports -----------------------------------

interface StateRow extends JsonObject {
  entity_id: string;
  state: string;
  attributes: JsonObject;
}

/** The entity id of the one entity shown under this name (read over REST). */
export async function entityNamed(ctx: VerbContext, name: string): Promise<string> {
  const seen = await observe<{ ids: string[] }>(
    ctx,
    '/api/states',
    `(states) => { const ids = states.filter((s) => s.attributes.friendly_name === ${JSON.stringify(name)}).map((s) => s.entity_id); return { done: ids.length === 1, ids }; }`,
    `Find "${name}"`,
  );
  if (!seen.satisfied || seen.data?.ids.length !== 1) throw new Error(`Expected one entity called "${name}", found ${seen.data?.ids.length ?? 0}`);
  return seen.data.ids[0];
}

/** Wait until every named entity reports the given state; returns whether they do. */
async function allReport(ctx: VerbContext, ids: string[], state: string, label: string): Promise<boolean> {
  const seen = await observe<{ off: string[] }>(
    ctx,
    '/api/states',
    `(states) => { const wrong = ${JSON.stringify(ids)}.filter((id) => { const s = states.find((x) => x.entity_id === id); return !s || s.state !== ${JSON.stringify(state)}; }); return { done: wrong.length === 0, off: wrong }; }`,
    label,
  );
  return seen.satisfied;
}

/** A light's brightness in percent once it is on (HA keeps 0-255). */
async function lightPercent(ctx: VerbContext, id: string, wanted: number, label: string): Promise<{ matches: boolean; state: string | null; percent: number | null }> {
  const seen = await observe<{ state: string | null; percent: number | null }>(
    ctx,
    '/api/states',
    `(states) => {
      const light = states.find((s) => s.entity_id === ${JSON.stringify(id)});
      if (!light) return { done: false, state: null, percent: null };
      const percent = typeof light.attributes.brightness === 'number' ? Math.round(light.attributes.brightness / 2.55) : null;
      return { done: light.state === 'on' && percent !== null && Math.abs(percent - ${wanted}) <= 1, state: light.state, percent };
    }`,
    label,
  );
  return { matches: seen.satisfied, state: seen.data?.state ?? null, percent: seen.data?.percent ?? null };
}

/** Put devices on or off the way an administrator tests: Tools > Actions. */
export async function setDevices(ctx: VerbContext, names: string[], on: boolean): Promise<boolean> {
  const ids = await Promise.all(names.map((name) => entityNamed(ctx, name)));
  const lines = [`action: homeassistant.turn_${on ? 'on' : 'off'}`, 'target:', '  entity_id:', ...ids.map((id) => `    - ${id}`), ''];
  const outcome = await performAction(ctx, lines.join('\n'), `Turn ${names.join(', ')} ${on ? 'on' : 'off'}`);
  if (!outcome.performed) throw new Error(`Home Assistant refused to turn ${names.join(', ')} ${on ? 'on' : 'off'}: ${outcome.error}`);
  return allReport(ctx, ids, on ? 'on' : 'off', `Wait for ${names.join(', ')} to be ${on ? 'on' : 'off'}`);
}

// --- Making scripts and automations ----------------------------------------

/** A new script written in the YAML editor and saved; its id is the address HA moves to. */
export async function createScript(ctx: VerbContext, base: string, lines: (named: string) => string[]): Promise<Made> {
  const named = unique(base);
  await goto(ctx, '/config/script/edit/new', 'Open a new script');
  await waitFor(ctx, target('ha-button', { text: 'Add action', within: SCRIPT_EDITOR }), 'Wait for the empty script editor');
  await editorMenu(ctx, SCRIPT_EDITOR, 'toggle_yaml_mode', 'Choose Edit in YAML');
  await waitFor(ctx, target('.cm-content', { within: 'ha-code-editor' }), 'Wait for the YAML editor');
  await pasteYaml(ctx, [`alias: "${named}"`, ...lines(named)], 'Paste the script YAML');
  await press(ctx, target(SAVE_BUTTON, { within: SCRIPT_EDITOR }), 'Press Save');
  if (!(await waitForPath(ctx, SAVED_SCRIPT, 'Wait for the save', 10_000))) throw new Error(`Home Assistant did not save the script "${named}"`);
  const { path } = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Read the saved address');
  const id = path.split('/').pop() as string;
  const record: Made = { name: named, id, entity: `script.${id}` };
  remember(ctx, 'script', base, record);
  return record;
}

/** A new automation pasted as YAML and saved; no trigger unless the lines add one. */
export async function createAutomation(ctx: VerbContext, base: string, lines: (named: string) => string[]): Promise<Made> {
  const named = unique(base);
  const { saved, id } = await createAutomationFromYaml(ctx, [`alias: "${named}"`, ...lines(named), ''].join('\n'));
  if (!saved || !id) throw new Error(`Home Assistant did not save the automation "${named}"`);
  const entity = await entityNamed(ctx, named);
  const record: Made = { name: named, id, entity };
  remember(ctx, 'automation', base, record);
  return record;
}

/** "Run actions" from the automation's own editor menu, as an owner tests one. */
export async function runFromEditor(ctx: VerbContext, automation: Made): Promise<void> {
  await goto(ctx, `/config/automation/edit/${automation.id}`, `Open ${automation.name}`);
  await waitFor(ctx, target('ha-button', { text: 'Add trigger', within: AUTOMATION_EDITOR }), 'Wait for the automation editor');
  await editorMenu(ctx, AUTOMATION_EDITOR, 'run', 'Choose Run actions');
  ctx.state.set('lastRun', automation);
}

/**
 * The steps the latest run drew, with the outcome HA announces for each
 * ("Turn on light, executed", "Set thermostat target, error"). The trace is
 * read until `ready` holds, reloading the page between reads: a run that is
 * still finishing has not drawn its last step yet.
 */
export async function latestRun(
  ctx: VerbContext,
  kind: 'automation' | 'script',
  id: string,
  ready: (labels: string[]) => boolean,
): Promise<{ labels: string[]; ready: boolean }> {
  const page = kind === 'automation' ? 'ha-automation-trace' : 'ha-script-trace';
  let labels: string[] = [];
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    await goto(ctx, `/config/${kind}/trace/${id}`, `Open the ${kind} traces (read ${attempt})`);
    if (await appears(ctx, target('hat-graph-node', { within: page }), 'Wait for the latest run', 8_000)) {
      ({ labels } = await read<{ labels: string[] }>(
        ctx,
        `(ha) => ({ labels: ha.deepAll('hat-graph-node', ha.deepAll(${JSON.stringify(page)})[0] ?? document).map((n) => n.getAttribute('aria-label') ?? '').filter(Boolean) })`,
        'Read the steps of the latest run',
      ));
      if (ready(labels)) return { labels, ready: true };
    }
  }
  await capture(ctx, 'The trace never reached the expected state');
  return { labels: [], ready: false };
}

const failed = (label: string) => label.endsWith(', error');
const ran = (label: string) => label.endsWith(', executed');

// The failing last step of the scripts below: no thermostat accepts 1000
// degrees, so HA rejects the call when it runs (a run-time error the trace
// records against that step), the same failure the continue-on-error
// scenarios use.
const FAILING_STEP = ['  - action: climate.set_temperature', '    target:', '      entity_id: climate.hvac', '    data:', '      temperature: 1000'];

// --- Verbs --------------------------------------------------------------------

export const verbs = {
  async turnOff(ctx: VerbContext, body?: { switch?: string; first_light?: string; second_light?: string }): Promise<{ off: boolean }> {
    const { switch: sw, first_light: first, second_light: second } = need('turnOff', body, 'switch', 'first_light', 'second_light');
    return { off: await setDevices(ctx, [sw, first, second], false) };
  },

  async turnLightsOff(ctx: VerbContext, body?: { first_light?: string; second_light?: string }): Promise<{ off: boolean }> {
    const { first_light: first, second_light: second } = need('turnLightsOff', body, 'first_light', 'second_light');
    return { off: await setDevices(ctx, [first, second], false) };
  },

  async turnSwitchOff(ctx: VerbContext, body?: { switch?: string }): Promise<{ off: boolean }> {
    return { off: await setDevices(ctx, [need('turnSwitchOff', body, 'switch').switch], false) };
  },

  async turnSwitchOn(ctx: VerbContext, body?: { switch?: string }): Promise<{ on: boolean }> {
    return { on: await setDevices(ctx, [need('turnSwitchOn', body, 'switch').switch], true) };
  },

  async lightAt(ctx: VerbContext, body?: { light?: string; percent?: string }): Promise<{ matches: boolean; percent: number | null }> {
    const { light, percent } = need('lightAt', body, 'light', 'percent');
    const id = await entityNamed(ctx, light);
    const outcome = await performAction(ctx, ['action: light.turn_on', 'target:', `  entity_id: ${id}`, 'data:', `  brightness_pct: ${percent}`, ''].join('\n'), `Turn ${light} on at ${percent}%`);
    if (!outcome.performed) throw new Error(`Home Assistant refused to turn ${light} on: ${outcome.error}`);
    return lightPercent(ctx, id, Number(percent), `Wait for ${light} at ${percent}%`);
  },

  // --- Calling a script directly, or starting it in the background. ---

  // Turns the light on, then waits for the switch to be on before failing:
  // the switch is the owner's hand on the script, so the scenario decides
  // when it ends instead of racing a timer. The timeout is only a safety
  // net so a scenario that dies midway cannot leave a script running for
  // good on the shared instance.
  async saveWaitingScript(ctx: VerbContext, body?: { script?: string; light?: string; switch?: string }): Promise<{ saved: boolean }> {
    const { script, light, switch: sw } = need('saveWaitingScript', body, 'script', 'light', 'switch');
    const lightId = await entityNamed(ctx, light);
    const switchId = await entityNamed(ctx, sw);
    await createScript(ctx, script, () => [
      'sequence:',
      '  - action: light.turn_on',
      '    target:',
      `      entity_id: ${lightId}`,
      '  - wait_template: "{{ is_state(\'' + switchId + '\', \'on\') }}"',
      '    timeout: "00:03:00"',
      ...FAILING_STEP,
      'mode: single',
    ]);
    return { saved: true };
  },

  // `how` is "directly" (the script's own action, which waits) or
  // "background" (the Turn on script action, which does not).
  async saveCallerAutomation(ctx: VerbContext, body?: { automation?: string; script?: string; light?: string; how?: string }): Promise<{ saved: boolean }> {
    const { automation, script, light, how } = need('saveCallerAutomation', body, 'automation', 'script', 'light', 'how');
    const scriptRecord = made(ctx, 'script', script);
    const lightId = await entityNamed(ctx, light);
    const call = how === 'background' ? ['  - action: script.turn_on', '    target:', `      entity_id: ${scriptRecord.entity}`] : [`  - action: ${scriptRecord.entity}`];
    await createAutomation(ctx, automation, () => [
      'description: ""',
      'triggers: []',
      'conditions: []',
      'actions:',
      ...call,
      '  - action: light.turn_on',
      '    target:',
      `      entity_id: ${lightId}`,
      'mode: single',
    ]);
    return { saved: true };
  },

  async runAutomation(ctx: VerbContext, body?: { automation?: string }): Promise<{ started: boolean }> {
    await runFromEditor(ctx, made(ctx, 'automation', need('runAutomation', body, 'automation').automation));
    return { started: true };
  },

  // The script was held by the switch and then failed. The caller waited for
  // it, so its own next step never ran: the light is still off, and the
  // trace marks the run as stopped on an error.
  async stoppedOnScriptError(ctx: VerbContext, body?: { automation?: string; script?: string; light?: string }): Promise<{ scriptEnded: boolean; errorShown: boolean; lightOff: boolean; drawn: string }> {
    const { automation, script, light } = need('stoppedOnScriptError', body, 'automation', 'script', 'light');
    const scriptRecord = made(ctx, 'script', script);
    const scriptEnded = await allReport(ctx, [scriptRecord.entity], 'off', 'Wait for the script to end');
    const run = await latestRun(ctx, 'automation', made(ctx, 'automation', automation).id, (labels) => labels.some(failed));
    const lightId = await entityNamed(ctx, light);
    const lightOff = await allReport(ctx, [lightId], 'off', `Check ${light} stayed off`);
    return { scriptEnded, errorShown: run.ready, lightOff, drawn: run.labels.join(' | ') };
  },

  // The script is still waiting on the switch (running), yet the light the
  // caller turns on afterwards is already on: the caller did not wait.
  async lightOnWhileScriptWaits(ctx: VerbContext, body?: { light?: string; script?: string }): Promise<{ both: boolean }> {
    const { light, script } = need('lightOnWhileScriptWaits', body, 'light', 'script');
    const lightId = await entityNamed(ctx, light);
    const scriptEntity = made(ctx, 'script', script).entity;
    const seen = await observe<{ light: string | null; script: string | null }>(
      ctx,
      '/api/states',
      `(states) => {
        const get = (id) => { const s = states.find((x) => x.entity_id === id); return s ? s.state : null; };
        const light = get(${JSON.stringify(lightId)}); const script = get(${JSON.stringify(scriptEntity)});
        return { done: light === 'on' && script === 'on', light, script };
      }`,
      `Wait for ${light} on while ${script} still runs`,
    );
    return { both: seen.satisfied };
  },

  // The script failed on its own, yet the automation that started it ran to
  // the end with no error in its trace.
  async finishedDespiteScript(ctx: VerbContext, body?: { automation?: string; script?: string }): Promise<{ scriptFailed: boolean; automationClean: boolean; automationSteps: number; drawn: string }> {
    const { automation, script } = need('finishedDespiteScript', body, 'automation', 'script');
    const scriptRecord = made(ctx, 'script', script);
    await allReport(ctx, [scriptRecord.entity], 'off', 'Wait for the script to end');
    const scriptRun = await latestRun(ctx, 'script', scriptRecord.id, (labels) => labels.some(failed));
    const automationRun = await latestRun(ctx, 'automation', made(ctx, 'automation', automation).id, (labels) => labels.filter(ran).length >= 2);
    return {
      scriptFailed: scriptRun.ready,
      automationClean: automationRun.ready && !automationRun.labels.some(failed),
      automationSteps: automationRun.labels.filter(ran).length,
      drawn: automationRun.labels.join(' | '),
    };
  },


  // --- Response variables ---

  // A light action asked for a response variable: lights return no data, so
  // HA fails the step when it runs and the automation stops there.
  async saveResponseOnLight(ctx: VerbContext, body?: { automation?: string; first_light?: string; second_light?: string }): Promise<{ saved: boolean }> {
    const { automation, first_light: first, second_light: second } = need('saveResponseOnLight', body, 'automation', 'first_light', 'second_light');
    const firstId = await entityNamed(ctx, first);
    const secondId = await entityNamed(ctx, second);
    await createAutomation(ctx, automation, () => [
      'triggers: []',
      'conditions: []',
      'actions:',
      '  - action: light.turn_on',
      '    target:',
      `      entity_id: ${firstId}`,
      '    response_variable: reply',
      '  - action: light.turn_on',
      '    target:',
      `      entity_id: ${secondId}`,
      'mode: single',
    ]);
    return { saved: true };
  },

  // Asks a calendar for the next day's events. `notify` keeps them in a
  // response variable and posts them as a notification; without it the
  // action has nowhere to return its data.
  async saveCalendarAutomation(ctx: VerbContext, body?: { automation?: string; calendar?: string; title?: string; mode?: string }): Promise<{ saved: boolean }> {
    const { automation, calendar, mode } = need('saveCalendarAutomation', body, 'automation', 'calendar', 'mode');
    const calendarId = await entityNamed(ctx, calendar);
    const lines = ['triggers: []', 'conditions: []', 'actions:', '  - action: calendar.get_events', '    target:', `      entity_id: ${calendarId}`, '    data:', '      duration:', '        hours: 24'];
    if (mode === 'notify') {
      const title = unique(need('saveCalendarAutomation', body, 'title').title);
      ctx.state.set(`notification:${body?.title}`, title);
      lines.push(
        '    response_variable: agenda',
        '  - action: persistent_notification.create',
        '    data:',
        `      title: "${title}"`,
        `      message: "{{ agenda['${calendarId}'].events | map(attribute='summary') | join(', ') }}"`,
      );
    }
    lines.push('mode: single');
    await createAutomation(ctx, automation, () => lines);
    return { saved: true };
  },

  async stoppedOnError(ctx: VerbContext, body?: { automation?: string }): Promise<{ errorShown: boolean; drawn: string }> {
    const run = await latestRun(ctx, 'automation', made(ctx, 'automation', need('stoppedOnError', body, 'automation').automation).id, (labels) => labels.some(failed));
    return { errorShown: run.ready, drawn: run.labels.join(' | ') };
  },

  // The notification drawer holds the event the calendar reported.
  async notificationLists(ctx: VerbContext, body?: { title?: string; calendar?: string }): Promise<{ shown: boolean; text: string; summary: string; drawn: string }> {
    const { title, calendar } = need('notificationLists', body, 'title', 'calendar');
    const tagged = ctx.state.get(`notification:${title}`) as string;
    const calendarId = await entityNamed(ctx, calendar);
    const states = await observe<{ summary: string }>(
      ctx,
      '/api/states',
      `(states) => { const c = states.find((s) => s.entity_id === ${JSON.stringify(calendarId)}); return { done: !!c && !!c.attributes.message, summary: c ? String(c.attributes.message || '') : '' }; }`,
      `Read the next event of ${calendar}`,
    );
    const summary = states.data?.summary ?? '';
    await goto(ctx, '/home', 'Open the Overview');
    const bell = target('#sidebar-notifications', { within: 'ha-sidebar' });
    await waitFor(ctx, bell, 'Wait for Notifications in the sidebar', 20_000);
    await press(ctx, bell, 'Open Notifications');
    const seen = await until<{ text: string }>(
      ctx,
      `(ha) => {
        const drawer = ha.deepAll('notification-drawer')[0];
        const items = drawer ? ha.deepAll('persistent-notification-item', drawer).filter(ha.visible).map((item) => (${TEXT})(item)) : [];
        const text = items.find((t) => t.includes(${JSON.stringify(tagged)})) ?? '';
        return { done: text !== '', text };
      }`,
      `Look for "${tagged}"`,
      10_000,
    );
    await capture(ctx, 'The notifications');
    const text = seen.data?.text ?? '';
    const shown = seen.satisfied && summary !== '' && text.includes(summary);
    // When the notification is missing, say what the automation's run drew.
    const last = ctx.state.get('lastRun') as Made | undefined;
    const run = !shown && last ? await latestRun(ctx, 'automation', last.id, () => true) : null;
    return { shown, text, summary, drawn: run ? run.labels.join(' | ') : '' };
  },

  // --- Script fields ---

  // `mode` "required" keeps the field required in the editor but reads it
  // bare in the template; "default" gives the template a fallback.
  async saveFieldScript(ctx: VerbContext, body?: { script?: string; light?: string; mode?: string }): Promise<{ saved: boolean }> {
    const { script, light, mode } = need('saveFieldScript', body, 'script', 'light', 'mode');
    const lightId = await entityNamed(ctx, light);
    await createScript(ctx, script, () => [
      'fields:',
      '  level:',
      '    name: Level',
      '    required: true',
      '    selector:',
      '      number:',
      '        min: 1',
      '        max: 100',
      'sequence:',
      '  - action: light.turn_on',
      '    target:',
      `      entity_id: ${lightId}`,
      '    data:',
      mode === 'default' ? '      brightness_pct: "{{ level | default(40) }}"' : '      brightness_pct: "{{ level }}"',
      'mode: single',
    ]);
    return { saved: true };
  },

  // An automation calls the script by its own action, with or without a
  // level, and is run from its editor. The Actions tool refuses a call that
  // lacks a required field before Home Assistant ever runs the script, so
  // it cannot stand in for an automation here.
  async callScript(ctx: VerbContext, body?: { script?: string; level?: string }): Promise<{ started: boolean }> {
    const { script } = need('callScript', body, 'script');
    const record = made(ctx, 'script', script);
    const caller = await createAutomation(ctx, `Caller of ${script}${body?.level ? ' with level' : ''}`, () => [
      'triggers: []',
      'conditions: []',
      'actions:',
      `  - action: ${record.entity}`,
      ...(body?.level ? ['    data:', `      level: ${body.level}`] : []),
      'mode: single',
    ]);
    ctx.state.set(`call:${script}`, caller);
    await runFromEditor(ctx, caller);
    return { started: true };
  },

  async callFailed(ctx: VerbContext, body?: { script?: string }): Promise<{ failed: boolean; drawn: string }> {
    const caller = ctx.state.get(`call:${need('callFailed', body, 'script').script}`) as Made | undefined;
    if (!caller) throw new Error('The script was never called in this scenario');
    const run = await latestRun(ctx, 'automation', caller.id, (labels) => labels.some(failed));
    return { failed: run.ready, drawn: run.labels.join(' | ') };
  },

  // A script that can only see what it is handed. `trigger` exists inside
  // the automation, not inside the script it calls.
  async saveTriggerScript(ctx: VerbContext, body?: { script?: string; light?: string }): Promise<{ saved: boolean }> {
    const { script, light } = need('saveTriggerScript', body, 'script', 'light');
    const lightId = await entityNamed(ctx, light);
    await createScript(ctx, script, () => [
      'sequence:',
      '  - action: light.turn_on',
      '    target:',
      `      entity_id: ${lightId}`,
      '    data:',
      '      brightness_pct: "{{ 90 if trigger is defined else 35 }}"',
      'mode: single',
    ]);
    return { saved: true };
  },

  async saveTriggerAutomation(ctx: VerbContext, body?: { automation?: string; switch?: string; own_light?: string; script?: string }): Promise<{ saved: boolean }> {
    const { automation, switch: sw, own_light: ownLight, script } = need('saveTriggerAutomation', body, 'automation', 'switch', 'own_light', 'script');
    const switchId = await entityNamed(ctx, sw);
    const ownId = await entityNamed(ctx, ownLight);
    await createAutomation(ctx, automation, () => [
      'triggers:',
      '  - trigger: state',
      `    entity_id: ${switchId}`,
      '    to: "on"',
      'conditions: []',
      'actions:',
      '  - action: light.turn_on',
      '    target:',
      `      entity_id: ${ownId}`,
      '    data:',
      '      brightness_pct: "{{ 90 if trigger is defined else 35 }}"',
      `  - action: ${made(ctx, 'script', script).entity}`,
      'mode: single',
    ]);
    return { saved: true };
  },

  // --- Temporary scenes ---

  // Snapshot a light, dim it, hold until the switch is on (the movie
  // ends), then bring the snapshot back.
  async saveSnapshotAutomation(ctx: VerbContext, body?: { automation?: string; light?: string; switch?: string; scene?: string }): Promise<{ saved: boolean }> {
    const { automation, light, switch: sw, scene } = need('saveSnapshotAutomation', body, 'automation', 'light', 'switch', 'scene');
    const lightId = await entityNamed(ctx, light);
    const switchId = await entityNamed(ctx, sw);
    const sceneId = unique(scene).toLowerCase().replace(/[^a-z0-9]+/g, '_');
    ctx.state.set(`scene:${scene}`, sceneId);
    await createAutomation(ctx, automation, () => [
      'triggers: []',
      'conditions: []',
      'actions:',
      '  - action: scene.create',
      '    data:',
      `      scene_id: ${sceneId}`,
      '      snapshot_entities:',
      `        - ${lightId}`,
      '  - action: light.turn_on',
      '    target:',
      `      entity_id: ${lightId}`,
      '    data:',
      '      brightness_pct: 20',
      '  - wait_template: "{{ is_state(\'' + switchId + '\', \'on\') }}"',
      '    timeout: "00:03:00"',
      '  - action: scene.turn_on',
      '    target:',
      `      entity_id: scene.${sceneId}`,
      'mode: single',
    ]);
    return { saved: true };
  },

  async sceneExists(ctx: VerbContext, body?: { scene?: string; expect?: string }): Promise<{ matches: boolean }> {
    const { scene, expect } = need('sceneExists', body, 'scene', 'expect');
    const sceneId = ctx.state.get(`scene:${scene}`) as string;
    const seen = await observe<{ present: boolean }>(
      ctx,
      '/api/states',
      `(states) => { const present = states.some((s) => s.entity_id === ${JSON.stringify(`scene.${sceneId}`)}); return { done: present === ${expect === 'present'}, present }; }`,
      `Look for scene.${sceneId}`,
    );
    return { matches: seen.satisfied };
  },

  // The Scenes page draws a row for the scene an action created, but it is
  // not a saved scene: opening the row does not lead to the scene editor.
  async sceneRowCannotBeEdited(ctx: VerbContext, body?: { scene?: string }): Promise<{ listed: boolean; opensEditor: boolean; path: string }> {
    const sceneId = ctx.state.get(`scene:${need('sceneRowCannotBeEdited', body, 'scene').scene}`) as string;
    await goto(ctx, '/config/scene/dashboard', 'Open Scenes');
    const row = target('div.mdc-data-table__row', { textIncludes: sceneId, within: 'ha-scene-dashboard' });
    const listed = await appears(ctx, row, `Look for ${sceneId}`, 10_000);
    if (!listed) return { listed, opensEditor: false, path: '' };
    await press(ctx, row, `Open ${sceneId}`);
    await appears(ctx, target('ha-more-info-dialog', {}), 'Wait for what the row opens', 5_000);
    const { path } = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Read the address');
    await capture(ctx, 'What the scene row opened');
    return { listed, opensEditor: path.startsWith('/config/scene/edit/'), path };
  },

  async reloadScenes(ctx: VerbContext): Promise<{ reloaded: boolean }> {
    const outcome = await performAction(ctx, 'action: scene.reload\n', 'Reload the scenes');
    return { reloaded: outcome.performed };
  },

  async deviceIs(ctx: VerbContext, body?: { device?: string; state?: string }): Promise<{ matches: boolean }> {
    const { device, state } = need('deviceIs', body, 'device', 'state');
    const id = await entityNamed(ctx, device);
    return { matches: await allReport(ctx, [id], state, `Check ${device} is ${state}`) };
  },

  async lightIsAt(ctx: VerbContext, body?: { light?: string; percent?: string }): Promise<{ matches: boolean; percent: number | null; state: string | null }> {
    const { light, percent } = need('lightIsAt', body, 'light', 'percent');
    return lightPercent(ctx, await entityNamed(ctx, light), Number(percent), `Check ${light} is at ${percent}%`);
  },
};

export const verbsMeta = {
  turnOff: { title: 'Switch off a switch and two lights' },
  turnLightsOff: { title: 'Switch off two lights' },
  turnSwitchOff: { title: 'Switch off a switch' },
  turnSwitchOn: { title: 'Switch on a switch' },
  lightAt: { title: 'Put a light at an exact brightness' },
  saveWaitingScript: { title: 'Save a script that waits for a switch and then fails' },
  saveCallerAutomation: { title: 'Save an automation that calls a script, then turns on a light' },
  runAutomation: { title: 'Run an automation from its editor' },
  stoppedOnScriptError: { title: "Check the caller stopped on the script's error" },
  lightOnWhileScriptWaits: { title: 'Check the light is on while the script still waits' },
  finishedDespiteScript: { title: 'Check the caller finished although the script failed' },
  deviceIs: { title: 'Check a device state' },
  saveResponseOnLight: { title: 'Save an automation that asks a light for a response variable' },
  saveCalendarAutomation: { title: 'Save an automation that asks a calendar for events' },
  stoppedOnError: { title: 'Check the latest run stopped on an error' },
  notificationLists: { title: 'Check a notification lists the calendar event' },
  saveFieldScript: { title: 'Save a script with a field' },
  callScript: { title: 'Call a script from YAML' },
  callFailed: { title: 'Check the script call failed' },
  saveTriggerScript: { title: 'Save a script that looks for a trigger' },
  saveTriggerAutomation: { title: 'Save an automation that looks for a trigger and calls a script' },
  saveSnapshotAutomation: { title: 'Save an automation with a temporary scene' },
  sceneExists: { title: 'Check a scene exists' },
  sceneRowCannotBeEdited: { title: 'Check the temporary scene row does not open the editor' },
  reloadScenes: { title: 'Reload the scenes' },
  lightIsAt: { title: 'Check a light brightness' },
};
