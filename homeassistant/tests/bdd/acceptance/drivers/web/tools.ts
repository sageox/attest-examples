import type { VerbContext } from '@sageox/attest';

import type { HaUiAction } from '../../../executors/ha-ui.js';
import { verbs as automations } from './automations.js';
import { capture, goto, paste, press, read, target, type, until, waitFor, waitForPath } from './home.js';
import { appears, runTag } from './login.js';

// Settings > Tools (Developer tools before 2026.8): States, Actions,
// Template, Events and Assist. The Actions tool is also how a scenario makes
// Home Assistant do something a person can only trigger from an integration
// (log an error, raise a notification): `performActionYaml` below.

const TOOLS = 'ha-panel-tools';
const ACTIONS = 'tools-action';
const STATES = 'tools-state';
const TEMPLATE = 'tools-template';
const EVENTS = 'tools-event';
const SUBSCRIBE = 'event-subscribe-card';
const ASSIST = 'tools-assist';
const MORE_INFO = 'ha-more-info-dialog';

function need(verb: string, body: Record<string, unknown> | undefined, ...keys: string[]): Record<string, string> {
  for (const key of keys) {
    if (body?.[key] === undefined || body[key] === '') throw new Error(`${verb} needs ${keys.join(', ')}`);
  }
  return body as Record<string, string>;
}

function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`No ${what} recorded yet: an earlier step must set it up`);
  return value;
}

/** The entity id behind a name the owner sees, read from the frontend's own state. */
export async function entityIdFor(ctx: VerbContext, name: string, domain: string): Promise<string> {
  const { ids } = await read<{ ids: string[] }>(
    ctx,
    `() => {
      const root = document.querySelector('home-assistant');
      const states = root && root.hass ? root.hass.states : {};
      return { ids: Object.keys(states).filter((id) => id.startsWith(${JSON.stringify(`${domain}.`)}) && states[id].attributes.friendly_name === ${JSON.stringify(name)}) };
    }`,
    `Find the ${domain} named ${name}`,
  );
  if (ids.length !== 1) throw new Error(`Expected one ${domain} named "${name}", found ${ids.length}`);
  return ids[0];
}

/**
 * Tools > Actions in YAML mode: paste one action and press "Perform action".
 * The button turns green (success) or red (error) for two seconds; that,
 * watched with a sticky flag, is the proof the action ran.
 */
export async function performActionYaml(ctx: VerbContext, yaml: string, label: string): Promise<{ ran: boolean; error: string | null }> {
  await goto(ctx, '/config/tools/action', 'Open Tools > Actions');
  const yamlMode = target('ha-button', { text: 'YAML mode', within: ACTIONS });
  await waitFor(ctx, yamlMode, 'Wait for the Actions tool', 20_000);
  await press(ctx, yamlMode, 'Switch to YAML mode');
  const editor = target('.cm-content', { within: ACTIONS });
  await waitFor(ctx, editor, 'Wait for the action YAML editor');
  await press(ctx, editor, 'Click into the action YAML');
  await paste(ctx, editor, yaml, label);
  return performAndWatch(ctx);
}

async function performAndWatch(ctx: VerbContext): Promise<{ ran: boolean; error: string | null }> {
  await press(ctx, target('ha-progress-button', { within: ACTIONS }), 'Press Perform action');
  const watch = await until<{ result: string | null; error: string | null }>(
    ctx,
    `(ha) => {
      const tool = ha.deepAll('${ACTIONS}')[0];
      const button = tool ? ha.deepAll('ha-progress-button', tool)[0] : null;
      const result = button ? button._result || null : null;
      const alert = tool ? ha.deepAll('ha-alert[alert-type="error"]', tool).filter(ha.visible).map(ha.text).join(' | ') : '';
      return { done: !!result || !!alert, result, error: alert || null, success: result === 'success', failure: result === 'error' || !!alert };
    }`,
    'Wait for the action to finish',
    15_000,
    ['success', 'failure'],
  );
  await capture(ctx, 'After Perform action');
  return { ran: watch.ever.success === true && watch.ever.failure !== true, error: watch.data?.error ?? null };
}

// --- Files in the configuration directory ----------------------------------
//
// A few intents start from something a person did outside the browser: edited
// a YAML file by hand, or dropped a custom integration into custom_components.
// This fixture has no file editor (the File editor app needs the Supervisor),
// so a scenario puts those files in place through Home Assistant's own
// Downloader integration, set up to save into the configuration directory,
// fetching them from the suite's blueprint server (ha/compose.yaml
// `blueprints`), which serves tests/bdd/acceptance/fixtures/blueprints/
// <name>.yaml to the HA containers. That is test data in the scenario's own
// disposable instance, placed with HA's own UI; Home Assistant itself is not
// changed. Every scenario that sets Downloader up removes it again.

const FILE_SERVER = 'http://blueprints:8080';
const CONFIG_DIR = '/config';
const INTEGRATIONS = 'ha-config-integrations-dashboard';
const ADD_INTEGRATION = 'dialog-add-integration';
const FLOW = 'dialog-data-entry-flow';
const TEXT_INPUT = 'input:not([type="checkbox"]):not([type="file"]):not([type="radio"])';
// What Add integration shows instead of a setup for an integration that
// allows one entry and has it ("This integration allows only one configuration").
const SINGLE_ENTRY = 'dialog-single-config-entry-warning';

/** Settings > Integrations > Add integration > `brand`: the first step of its setup is showing. */
export async function startAddingIntegration(ctx: VerbContext, brand: string): Promise<void> {
  await goto(ctx, '/config/integrations/dashboard', 'Open Integrations');
  const add = target('ha-button', { text: 'Add integration', within: INTEGRATIONS });
  await waitFor(ctx, add, 'Wait for Integrations', 20_000);
  await press(ctx, add, 'Press Add integration');
  const search = target(TEXT_INPUT, { within: ADD_INTEGRATION });
  await waitFor(ctx, search, 'Wait for the integration search');
  await type(ctx, search, brand, `Search for ${brand}`);
  await press(ctx, target('button', { text: brand, within: ADD_INTEGRATION }), `Choose ${brand}`, 15_000);
}

/**
 * What the setup dialog shows now: a form field, the success step (Finish),
 * or an abort (Home Assistant refused, e.g. "Already configured").
 */
async function flowOutcome(ctx: VerbContext, field: string | null, label: string): Promise<{ form: boolean; finished: boolean; aborted: string | null }> {
  const seen = await until<{ form: boolean; finished: boolean; aborted: string | null }>(
    ctx,
    `(ha) => {
      const flow = ha.deepAll('${FLOW}')[0];
      const form = !!flow && ${field ? `ha.deepAll(${JSON.stringify(field)}, flow).some(ha.visible)` : 'false'};
      const finished = !!flow && ha.deepAll('step-flow-create-entry').some(ha.visible);
      const abort = flow ? ha.deepAll('step-flow-abort').find(ha.visible) : null;
      const aborted = abort ? ha.text(abort) || 'aborted' : null;
      return { done: form || finished || !!aborted, form, finished, aborted };
    }`,
    label,
    20_000,
  );
  await capture(ctx, label);
  return { form: seen.data?.form === true, finished: seen.data?.finished === true, aborted: seen.data?.aborted ?? null };
}

/** Close the setup dialog with its own button (Finish, or Close after an abort). */
async function closeFlow(ctx: VerbContext): Promise<void> {
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Close the setup dialog');
}

/**
 * Downloader, saving into the configuration directory. Downloader allows one
 * entry; an entry a stopped run left behind is reused (only this suite's
 * scenarios set it up, always with the configuration directory).
 */
export async function setUpDownloader(ctx: VerbContext): Promise<{ ready: boolean; reused: boolean }> {
  await startAddingIntegration(ctx, 'Downloader');
  const dirField = 'input[name="download_dir"]';
  // With an entry already there, Home Assistant answers before any setup
  // starts: "This integration allows only one configuration".
  const already = await until(
    ctx,
    `(ha) => {
      const single = ha.deepAll('${SINGLE_ENTRY}').some((d) => ha.deepAll('ha-button', d).some(ha.visible));
      const flow = ha.deepAll('${FLOW}').some((f) => ha.deepAll(${JSON.stringify(dirField)}, f).some(ha.visible) || ha.deepAll('step-flow-abort').some(ha.visible));
      return { done: single || flow, single };
    }`,
    'Wait for Home Assistant to answer',
    20_000,
    ['single'],
  );
  if (already.ever.single) {
    await capture(ctx, 'Downloader is already set up');
    await press(ctx, target('ha-button', { text: 'Close', within: SINGLE_ENTRY }), 'Close');
    return { ready: true, reused: true };
  }
  const first = await flowOutcome(ctx, dirField, 'Wait for the Downloader setup');
  if (first.aborted) {
    await closeFlow(ctx);
    return { ready: true, reused: true };
  }
  if (!first.form) return { ready: false, reused: false };
  await type(ctx, target(dirField, { within: FLOW }), CONFIG_DIR, 'Save downloads into the configuration directory');
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Press Submit');
  const done = await flowOutcome(ctx, null, 'Wait for Downloader to be set up');
  if (done.finished || done.aborted) await closeFlow(ctx);
  return { ready: done.finished, reused: false };
}

/**
 * Save the corpus file `fixture` (fixtures/blueprints/<fixture>.yaml) as
 * `path` in the configuration directory, replacing whatever is there:
 * Tools > Actions, "Downloader: Download file". Needs setUpDownloader first.
 */
export async function placeConfigFile(ctx: VerbContext, fixture: string, path: string): Promise<{ placed: boolean; error: string | null }> {
  const slash = path.lastIndexOf('/');
  const subdir = slash >= 0 ? path.slice(0, slash) : null;
  const filename = path.slice(slash + 1);
  const yaml = [
    'action: downloader.download_file',
    'data:',
    // The tag only varies the address; the server hands out <fixture>.yaml.
    `  url: ${FILE_SERVER}/${fixture}.${runTag()}.yaml`,
    ...(subdir ? [`  subdir: ${subdir}`] : []),
    `  filename: ${filename}`,
    '  overwrite: true',
  ].join('\n');
  const outcome = await performActionYaml(ctx, `${yaml}\n`, `Download ${fixture} as ${path}`);
  return { placed: outcome.ran, error: outcome.error };
}

/** Page-side: an element's text through every nested shadow root (rows draw their title in their own). */
export const DEEP_TEXT = `(el) => {
  const walk = (node) => node.nodeType === 3 ? node.textContent : node.nodeType === 11 ? [...node.childNodes].map(walk).join(' ') : node.nodeType !== 1 || ['STYLE', 'SCRIPT'].includes(node.tagName) ? '' : node.shadowRoot ? walk(node.shadowRoot) + ' ' + [...node.childNodes].map(walk).join(' ') : [...node.childNodes].map(walk).join(' ');
  return walk(el).replace(/\\s+/g, ' ');
}`;

/**
 * Settings > Integrations > `domain` > the entry titled `title` > its menu >
 * Delete, confirmed. If Home Assistant says a restart finishes the removal,
 * that is acknowledged, not acted on. True once the entry is gone (or there
 * was none).
 */
export async function deleteConfigEntry(ctx: VerbContext, domain: string, title: string): Promise<boolean> {
  await goto(ctx, `/config/integrations/integration/${domain}`, `Open the ${domain} integration`);
  const entryRow = target('ha-config-entry-row', { textIncludes: title, within: 'ha-config-integration-page' });
  if (!(await appears(ctx, entryRow, `Look for "${title}"`, 15_000))) return true;
  const mark = `entry-${runTag()}`;
  const { found } = await read<{ found: boolean }>(
    ctx,
    `(ha) => {
      const rows = ha.deepAll('ha-config-entry-row').filter((r) => ha.visible(r) && (${DEEP_TEXT})(r).includes(${JSON.stringify(title)}));
      if (rows.length === 1) rows[0].setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
      return { found: rows.length === 1 };
    }`,
    `Find the one entry "${title}"`,
  );
  if (!found) throw new Error(`Not exactly one "${title}" entry under ${domain}`);
  await press(ctx, target('ha-dropdown > ha-icon-button', { within: `[data-bdd-mark="${mark}"]` }), `Open the menu of "${title}"`);
  await press(ctx, target('ha-dropdown-item[value="delete"]'), 'Choose Delete');
  const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
  await waitFor(ctx, confirm, 'Wait for the delete confirmation');
  await press(ctx, confirm, 'Confirm the delete');

  await until(
    ctx,
    `(ha) => ({ done: !ha.deepAll('dialog-box').some((d) => ha.deepAll('ha-button[slot="primaryAction"]', d).some((b) => ha.visible(b) && ha.text(b) === 'Delete')) })`,
    'Wait for the confirmation to close',
    10_000,
  );
  const note = await until(ctx, `(ha) => ({ done: ha.deepAll('dialog-box').some((d) => ha.deepAll('ha-button', d).some(ha.visible) && /restart/i.test((${DEEP_TEXT})(d))) })`, 'Look for "Restart required"', 3_000);
  if (note.satisfied) await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Acknowledge "Restart required"');
  const goneProjection = `(ha) => ({ done: ha.deepAll('ha-config-integration-page, ha-config-integrations-dashboard').some(ha.visible) && !ha.deepAll('ha-config-entry-row').some((r) => ha.visible(r) && (${DEEP_TEXT})(r).includes(${JSON.stringify(title)})) })`;
  let gone = await until(ctx, goneProjection, `Wait for "${title}" to go`, 10_000);
  if (!gone.satisfied) {
    // The page does not always redraw its list after a delete; a fresh load
    // shows what Home Assistant has.
    await goto(ctx, `/config/integrations/integration/${domain}`, `Open the ${domain} integration again`);
    gone = await until(ctx, goneProjection, `Check "${title}" is gone`, 10_000);
  }
  await capture(ctx, `"${title}" removed`);
  return gone.satisfied;
}

/**
 * Settings > Integrations > Downloader > Delete. Downloader cannot be
 * unloaded, so a restart finishes the removal; until then its action answers
 * "Downloader is not loaded".
 */
export function removeDownloader(ctx: VerbContext): Promise<boolean> {
  return deleteConfigEntry(ctx, 'downloader', 'Downloader');
}

// --- The YAML configuration (Tools > YAML) -----------------------------------

const YAML_TOOL = 'tools-yaml-config';
// The automation fixtures/blueprints/config-automations-hallway.yaml defines.
const YAML_AUTOMATION = 'Hallway light at dusk';

/** Tools > YAML > Check configuration: what Home Assistant says about the configuration. */
async function checkConfigurationNow(ctx: VerbContext): Promise<{ valid: boolean; headline: string; details: string }> {
  await goto(ctx, '/config/tools/yaml', 'Open Tools > YAML');
  const check = target('ha-button', { text: 'Check configuration', within: YAML_TOOL });
  await waitFor(ctx, check, 'Wait for Check configuration', 20_000);
  await press(ctx, check, 'Press Check configuration');
  const seen = await until<{ headline: string; invalid: boolean; details: string }>(
    ctx,
    `(ha) => {
      const tool = ha.deepAll('${YAML_TOOL}')[0];
      const result = tool ? ha.deepAll('.validate-result', tool).find(ha.visible) : null;
      const details = tool ? ha.deepAll('pre.validate-log', tool).filter(ha.visible).map(ha.text).join('\\n') : '';
      return { done: !!result && ha.text(result) !== '', headline: result ? ha.text(result) : '', invalid: !!result && result.classList.contains('invalid'), details };
    }`,
    'Wait for the result of the check',
    30_000,
  );
  await capture(ctx, 'The configuration check');
  const headline = seen.data?.headline ?? '';
  return { valid: seen.satisfied && seen.data?.invalid === false, headline, details: seen.data?.details ?? '' };
}

/** Tools > YAML > YAML configuration reloading > Automations; true once Home Assistant reports it done. */
async function reloadAutomationsFromTools(ctx: VerbContext): Promise<boolean> {
  await goto(ctx, '/config/tools/yaml', 'Open Tools > YAML');
  const reload = target('ha-call-service-button', { text: 'Automations', within: YAML_TOOL });
  await waitFor(ctx, reload, 'Wait for the reload list', 20_000);
  await press(ctx, reload, 'Reload automations');
  // The button flashes green (success) or red (error) for two seconds.
  const watch = await until(
    ctx,
    `(ha) => {
      const tool = ha.deepAll('${YAML_TOOL}')[0];
      const button = tool ? ha.deepAll('ha-call-service-button', tool).find((b) => ha.text(b) === 'Automations') : null;
      const progress = button ? ha.deepAll('ha-progress-button', button)[0] : null;
      const result = progress ? progress._result || null : null;
      return { done: !!result, success: result === 'success', failure: result === 'error' };
    }`,
    'Wait for the reload to finish',
    15_000,
    ['success', 'failure'],
  );
  await capture(ctx, 'Automations reloaded');
  return watch.ever.success === true && watch.ever.failure !== true;
}

// Its `id:` in the fixture: the automation editor's address.
const YAML_AUTOMATION_ID = 'bdd_hallway_light_at_dusk';

/**
 * The automation list, freshly loaded: whether a row shows this name, and the
 * state Home Assistant gives the automation (null when it has none). A
 * `loaded` automation is on or off; once its YAML is gone, HA keeps it as
 * "unavailable" until it is deleted. `presentWithinMs` is how long a row gets
 * to appear.
 */
export async function automationShown(ctx: VerbContext, name: string, presentWithinMs: number): Promise<{ listed: boolean; state: string | null; loaded: boolean }> {
  await goto(ctx, '/config/automation/dashboard', 'Open Automations');
  await waitFor(ctx, target('ha-automation-picker'), 'Wait for the automation list', 20_000);
  const seen = await until<{ listed: boolean; state: string | null }>(
    ctx,
    `(ha) => {
      const root = document.querySelector('home-assistant');
      const states = root && root.hass ? root.hass.states : {};
      const entity = Object.values(states).find((s) => s.entity_id.startsWith('automation.') && s.attributes.friendly_name === ${JSON.stringify(name)});
      const state = entity ? entity.state : null;
      const picker = ha.deepAll('ha-automation-picker')[0];
      const listed = !!picker && ha.deepAll('.mdc-data-table__row[role="row"]', picker).some((r) => ha.visible(r) && ha.text(r).includes(${JSON.stringify(name)}));
      return { done: listed && state !== null && state !== 'unavailable', listed, state };
    }`,
    `Look for "${name}" in the list`,
    presentWithinMs,
  );
  await capture(ctx, 'The automation list');
  const state = seen.data?.state ?? null;
  return { listed: seen.data?.listed === true, state, loaded: state === 'on' || state === 'off' };
}

/**
 * Delete the hand-written automation the way a person does (its editor's
 * menu > Delete): Home Assistant takes it out of automations.yaml, reloads,
 * and forgets the entity, so the list is clean. Writes the valid file first,
 * so it also works when the file was left broken, and loads it, so it also
 * works when only a leftover "unavailable" entry remained.
 */
async function deleteYamlAutomation(ctx: VerbContext): Promise<boolean> {
  await placeConfigFile(ctx, 'config-automations-hallway', 'automations.yaml');
  await reloadAutomationsFromTools(ctx);
  await goto(ctx, `/config/automation/edit/${YAML_AUTOMATION_ID}`, `Open ${YAML_AUTOMATION}`);
  await waitFor(ctx, target('ha-automation-editor'), 'Wait for the automation editor', 20_000);
  return (await automations.remove(ctx)).removed;
}

function lastCheck(ctx: VerbContext): { valid: boolean; headline: string; details: string } {
  return JSON.parse(remembered(ctx, 'configCheck', 'configuration check')) as { valid: boolean; headline: string; details: string };
}

/** The scenario's hand-written automation; the corpus has one, "Hallway light at dusk". */
function yamlAutomation(name: string | undefined): string {
  if (name !== YAML_AUTOMATION) throw new Error(`The hand-written YAML automation in the corpus is "${YAML_AUTOMATION}", not "${String(name)}"`);
  return name;
}

/** One row of Tools > States, as shown: the entity's state and its attributes. */
async function stateRow(ctx: VerbContext, name: string): Promise<{ found: boolean; entityId: string | null; state: string | null; attributes: string }> {
  const row = await until<{ found: boolean; entityId: string | null; state: string | null; attributes: string }>(
    ctx,
    `(ha) => {
      const list = ha.deepAll('tools-state-renderer')[0];
      const rows = list ? ha.deepAll('div.row[role="row"]', list).filter(ha.visible) : [];
      const row = rows.find((r) => ha.deepAll('span.secondary', r).some((s) => ha.text(s) === ${JSON.stringify(name)}));
      if (!row) return { done: false, found: false, entityId: null, state: null, attributes: '' };
      const cells = [...row.querySelectorAll('div.cell')];
      const link = row.querySelector('a');
      return {
        done: true,
        found: true,
        entityId: link ? ha.text(link) : null,
        state: cells[1] ? ha.text(cells[1]) : null,
        attributes: cells[cells.length - 1] ? ha.text(cells[cells.length - 1]) : '',
      };
    }`,
    `Find ${name} in the state list`,
    10_000,
  );
  await capture(ctx, `${name} in Tools > States`);
  return row.data ?? { found: false, entityId: null, state: null, attributes: '' };
}

/** Make a fan run or stop from its own dialog (the shareable ?more-info-entity-id link). */
async function setFan(ctx: VerbContext, name: string, on: boolean): Promise<{ done: boolean; shown: string }> {
  // Reached from the Overview so a member without admin rights can do it too.
  await goto(ctx, '/home', 'Open the Overview');
  const id = await entityIdFor(ctx, name, 'fan');
  await goto(ctx, `/home?more-info-entity-id=${encodeURIComponent(id)}`, `Open ${name}`);
  const stateLine = target('p.state', { within: 'ha-more-info-state-header' });
  await waitFor(ctx, stateLine, `Wait for ${name}'s dialog`, 15_000);
  const shown = async () =>
    (await read<{ shown: string }>(ctx, `(ha) => ({ shown: ha.deepAll('ha-more-info-state-header').flatMap((h) => ha.deepAll('p.state', h)).filter(ha.visible).map(ha.text)[0] || '' })`, `Read what ${name} shows`)).shown;
  const isOn = (text: string) => text !== '' && text !== 'Off';
  if (isOn(await shown()) !== on) {
    // A fan with a few fixed speeds shows them as choices, Off included; one
    // with a free percentage shows a slider and a power button beside it.
    const off = target('div[role="radio"][aria-label="Off"]', { within: MORE_INFO });
    if (await appears(ctx, off, `Look for ${name}'s speed choices`, 2_000)) {
      const choice = on ? target('div[role="radio"][aria-label="Low"]', { within: MORE_INFO }) : off;
      await press(ctx, choice, on ? `Run ${name} at Low` : `Choose Off for ${name}`);
    } else {
      await press(ctx, target('ha-outlined-icon-button', { within: MORE_INFO }), `Turn ${name} ${on ? 'on' : 'off'}`);
    }
    await until(
      ctx,
      `(ha) => { const s = ha.deepAll('ha-more-info-state-header').flatMap((h) => ha.deepAll('p.state', h)).filter(ha.visible).map(ha.text)[0] || ''; return { done: ${on ? "s !== '' && s !== 'Off'" : "s === 'Off'"} }; }`,
      `Wait for ${name} to show ${on ? 'it is running' : 'Off'}`,
      10_000,
    );
  }
  const now = await shown();
  await capture(ctx, `${name} is ${now}`);
  return { done: isOn(now) === on, shown: now };
}

export const verbs = {
  // Settings lists Tools (renamed from Developer tools in 2026.8, and moved
  // out of the sidebar); the person opens it from there.
  async openFromSettings(ctx: VerbContext): Promise<{ opened: boolean; toolsListed: boolean; developerToolsShown: boolean }> {
    await goto(ctx, '/config/dashboard', 'Open Settings');
    // The row's headline; a row's own text runs its headline and description together.
    const entry = target('span[slot="headline"]', { text: 'Tools', within: 'ha-config-dashboard' });
    const toolsListed = await appears(ctx, entry, 'Wait for the Tools entry in Settings', 20_000);
    const { developerToolsShown } = await read<{ developerToolsShown: boolean }>(
      ctx,
      `(ha) => ({ developerToolsShown: ha.deepAll('ha-sidebar, ha-config-dashboard').flatMap((host) => ha.deepAll('ha-list-item-button', host)).filter(ha.visible).some((item) => /developer tools/i.test(ha.text(item))) })`,
      'Look for anything still called Developer tools',
    );
    ctx.state.set('toolsEntry', JSON.stringify({ toolsListed, developerToolsShown }));
    if (!toolsListed) return { opened: false, toolsListed, developerToolsShown };
    await press(ctx, entry, 'Open Tools');
    const opened = await waitForPath(ctx, '/config/tools(/.*)?$', 'Wait for Tools', 15_000);
    await waitFor(ctx, target(TOOLS), 'Wait for the Tools page');
    return { opened, toolsListed, developerToolsShown };
  },

  async toolsEntry(ctx: VerbContext): Promise<{ toolsListed: boolean; developerToolsShown: boolean; onTools: boolean }> {
    const seen = JSON.parse(remembered(ctx, 'toolsEntry', 'visit to Settings')) as { toolsListed: boolean; developerToolsShown: boolean };
    const { onTools } = await read<{ onTools: boolean }>(ctx, `(ha) => ({ onTools: location.pathname.startsWith('/config/tools') && ha.deepAll('${TOOLS}').some(ha.visible) })`, 'Check Tools is open');
    await capture(ctx, 'Tools');
    return { ...seen, onTools };
  },

  async lookUpState(ctx: VerbContext, body?: { entity?: string }): Promise<{ found: boolean }> {
    const { entity } = need('lookUpState', body, 'entity');
    await goto(ctx, '/config/tools/state', 'Open Tools > States');
    const filter = target('ha-input-search[slot="filter-entities"]');
    await waitFor(ctx, filter, 'Wait for the entity filter', 20_000);
    await type(ctx, filter, entity, `Filter for ${entity}`);
    const row = await stateRow(ctx, entity);
    // What it was before anyone touched it in this scenario: "set back" restores this.
    if (row.found && row.state !== null) ctx.state.set(`stateBefore:${entity}`, row.state);
    return { found: row.found };
  },

  async currentState(ctx: VerbContext, body?: { entity?: string }) {
    const { entity } = need('currentState', body, 'entity');
    const row = await stateRow(ctx, entity);
    return {
      found: row.found,
      hasState: !!row.state,
      hasAttributes: /friendly_name/.test(row.attributes) && /unit_of_measurement/.test(row.attributes),
    };
  },

  async stateShown(ctx: VerbContext, body?: { entity?: string; state?: string }) {
    const { entity } = need('stateShown', body, 'entity', 'state');
    const state = body?.state === 'what it was' ? remembered(ctx, `stateBefore:${entity}`, `look-up of ${entity}`) : String(body?.state);
    // A state set a moment ago reaches the list over the websocket; give it a few seconds.
    await until(
      ctx,
      `(ha) => {
        const list = ha.deepAll('tools-state-renderer')[0];
        const rows = list ? ha.deepAll('div.row[role="row"]', list).filter(ha.visible) : [];
        const row = rows.find((r) => ha.deepAll('span.secondary', r).some((s) => ha.text(s) === ${JSON.stringify(entity)}));
        const cells = row ? [...row.querySelectorAll('div.cell')] : [];
        return { done: !!cells[1] && ha.text(cells[1]) === ${JSON.stringify(state)} };
      }`,
      `Wait for ${entity} to show ${state}`,
      10_000,
    );
    const row = await stateRow(ctx, entity);
    return {
      found: row.found,
      state: row.state,
      matches: row.state === state,
      // What a person reads in the Attributes column: unit, device class, name.
      hasAttributes: /friendly_name/.test(row.attributes) && /unit_of_measurement/.test(row.attributes),
    };
  },

  // Set state writes Home Assistant's own record of the entity, not the
  // device: "temporarily, for testing" in the person's words.
  async setStateTemporarily(ctx: VerbContext, body?: { entity?: string; state?: string }): Promise<{ set: boolean }> {
    const { entity } = need('setStateTemporarily', body, 'entity', 'state');
    const state = body?.state === 'what it was' ? remembered(ctx, `stateBefore:${entity}`, `look-up of ${entity}`) : String(body?.state);
    const row = await stateRow(ctx, entity);
    if (!row.found || !row.entityId) throw new Error(`${entity} is not listed in Tools > States`);
    await press(ctx, target('a', { text: row.entityId, within: 'tools-state-renderer' }), `Pick ${entity} to set its state`);
    const field = target('input', { within: 'ha-input.state-input' });
    await waitFor(ctx, field, 'Wait for the state field');
    await type(ctx, field, state, `Enter the state ${state}`);
    await press(ctx, target('ha-button', { text: 'Set state', within: STATES }), 'Press Set state');
    const changed = await until(
      ctx,
      `(ha) => {
        const list = ha.deepAll('tools-state-renderer')[0];
        const rows = list ? ha.deepAll('div.row[role="row"]', list) : [];
        const row = rows.find((r) => ha.deepAll('span.secondary', r).some((s) => ha.text(s) === ${JSON.stringify(entity)}));
        const cells = row ? [...row.querySelectorAll('div.cell')] : [];
        return { done: !!cells[1] && ha.text(cells[1]) === ${JSON.stringify(state)} };
      }`,
      `Wait for ${entity} to read ${state}`,
      10_000,
    );
    await capture(ctx, `${entity} set to ${state}`);
    return { set: changed.satisfied };
  },

  // --- Actions, the way a person builds one: pick, target, fields. ---

  async pickAction(ctx: VerbContext, body?: { action?: string }): Promise<{ picked: boolean }> {
    const { action } = need('pickAction', body, 'action');
    await goto(ctx, '/config/tools/action', 'Open Tools > Actions');
    const field = target('ha-picker-field', { within: 'ha-service-picker' });
    await waitFor(ctx, field, 'Wait for the action picker', 20_000);
    await press(ctx, field, 'Open the action picker');
    const search = target('input', { within: 'ha-picker-combo-box' });
    await waitFor(ctx, search, 'Wait for the action search');
    await type(ctx, search, action, `Search for ${action}`);
    await press(ctx, target('ha-list-item-option', { textIncludes: action, within: 'ha-picker-combo-box' }), `Pick ${action}`);
    const picked = await appears(ctx, target('ha-selector.target-selector', { within: ACTIONS }), 'Wait for the target picker', 10_000);
    return { picked };
  },

  async chooseTarget(ctx: VerbContext, body?: { entity?: string; kind?: string }): Promise<{ chosen: boolean }> {
    const { entity } = need('chooseTarget', body, 'entity');
    const scope = 'ha-selector.target-selector';
    await press(ctx, target('ha-button', { textIncludes: 'Add target', within: scope }), 'Press Add target');
    const search = target('input', { within: 'ha-picker-combo-box' });
    await waitFor(ctx, search, 'Wait for the target search');
    await type(ctx, search, entity, `Search for ${entity}`);
    // Pickers list an entity and its device under the same name; the entity
    // row's second line is its kind ("Fan").
    await press(ctx, target('ha-list-item-option', { text: entity, textIncludes: `${entity} ${body?.kind ?? 'Fan'}`, within: 'ha-picker-combo-box' }), `Pick ${entity}`);
    const chosen = await appears(ctx, target('*', { text: entity, within: scope }), `Wait for ${entity} to be the target`, 10_000);
    return { chosen };
  },

  // A field the action offers, e.g. "Percentage": tick it, then type the value.
  async setField(ctx: VerbContext, body?: { field?: string; value?: string }): Promise<{ set: boolean }> {
    const { field, value } = need('setField', body, 'field', 'value');
    const rowTarget = target('ha-settings-row', { textIncludes: field, within: ACTIONS });
    await waitFor(ctx, rowTarget, `Wait for the ${field} field`);
    const { index } = await read<{ index: number }>(
      ctx,
      `(ha) => {
        const tool = ha.deepAll('${ACTIONS}')[0];
        const rows = tool ? ha.deepAll('ha-settings-row', tool) : [];
        const i = rows.findIndex((r) => ha.deepAll('[slot="heading"]', r).some((h) => ha.text(h) === ${JSON.stringify(field)}));
        if (i < 0) return { index: -1 };
        const all = [...rows[i].parentNode.children].filter((c) => c.tagName === rows[i].tagName);
        return { index: all.indexOf(rows[i]) + 1 };
      }`,
      `Find the ${field} field`,
    );
    if (index < 1) throw new Error(`No ${field} field for this action`);
    const scoped = `ha-settings-row:nth-of-type(${index})`;
    const checkbox = target('ha-checkbox', { within: scoped });
    if (await appears(ctx, checkbox, `Look for the ${field} checkbox`, 2_000)) await press(ctx, checkbox, `Tick ${field}`);
    const input = target('input[type="number"]', { within: scoped });
    await waitFor(ctx, input, `Wait for the ${field} value box`);
    await type(ctx, input, value, `Set ${field} to ${value}`);
    return { set: true };
  },

  async perform(ctx: VerbContext): Promise<{ ran: boolean; error: string | null }> {
    const outcome = await performAndWatch(ctx);
    ctx.state.set('actionRan', outcome.ran ? 'yes' : 'no');
    return outcome;
  },

  async actionRan(ctx: VerbContext): Promise<{ ran: boolean }> {
    return { ran: remembered(ctx, 'actionRan', 'performed action') === 'yes' };
  },

  async switchActionToYaml(ctx: VerbContext): Promise<{ yaml: string }> {
    await press(ctx, target('ha-button', { text: 'YAML mode', within: ACTIONS }), 'Switch to YAML mode');
    const editor = target('.cm-content', { within: ACTIONS });
    await waitFor(ctx, editor, 'Wait for the action YAML');
    const { yaml } = await read<{ yaml: string }>(ctx, `(ha) => { const tool = ha.deepAll('${ACTIONS}')[0]; return { yaml: tool ? ha.deepAll('ha-code-editor', tool).map((e) => String(e.value || '')).join('\\n') : '' }; }`, 'Read the action YAML');
    ctx.state.set('actionYaml', yaml);
    return { yaml };
  },

  async yamlShows(ctx: VerbContext, body?: { entity?: string; field?: string; value?: string }) {
    const { entity, field, value } = need('yamlShows', body, 'entity', 'field', 'value');
    const yaml = remembered(ctx, 'actionYaml', 'action YAML');
    const entityId = await entityIdFor(ctx, entity, 'fan');
    await capture(ctx, 'The action in YAML');
    return {
      namesTarget: yaml.includes(entityId),
      hasField: new RegExp(`^\\s*${field}:\\s*${value}\\s*$`, 'm').test(yaml),
    };
  },

  // --- Template ---

  async typeTemplate(ctx: VerbContext, body?: { entity?: string }): Promise<{ typed: boolean }> {
    const { entity } = need('typeTemplate', body, 'entity');
    await goto(ctx, '/config/tools/template', 'Open Tools > Template');
    const editor = target('.cm-content', { within: '.edit-pane' });
    await waitFor(ctx, editor, 'Wait for the template editor', 20_000);
    const id = await entityIdFor(ctx, entity, 'fan');
    await press(ctx, editor, 'Click into the template editor');
    await paste(ctx, editor, `{{ states('${id}') }}`, `Type a template for ${entity}`);
    ctx.state.set('templateEntity', entity);
    return { typed: true };
  },

  // The rendered result as the page shows it, waited for up to `seconds`
  // with no interaction at all: proof the result follows the entity live.
  async templateResult(ctx: VerbContext, body?: { result?: string }): Promise<{ result: string | null; matches: boolean }> {
    const { result } = need('templateResult', body, 'result');
    const watch = await until<{ result: string | null }>(
      ctx,
      `(ha) => { const pre = ha.deepAll('pre.rendered').filter(ha.visible)[0]; const result = pre ? ha.text(pre) : null; return { done: result === ${JSON.stringify(result)}, result }; }`,
      `Watch the result for "${result}"`,
      15_000,
    );
    await capture(ctx, 'The template result');
    return { result: watch.data?.result ?? null, matches: watch.satisfied };
  },

  async setFanRunning(ctx: VerbContext, body?: { fan?: string; on?: string }) {
    const { fan, on } = need('setFanRunning', body, 'fan', 'on');
    if (!['on', 'off', 'yes', 'no'].includes(on)) throw new Error(`A fan is on or off, not "${on}"`);
    return setFan(ctx, fan, on === 'yes' || on === 'on');
  },

  // --- Events ---

  async listenForEvents(ctx: VerbContext, body?: { event?: string }): Promise<{ listening: boolean }> {
    const { event } = need('listenForEvents', body, 'event');
    await goto(ctx, '/config/tools/event', 'Open Tools > Events');
    // The card's first field is "Event to subscribe to"; the second is a filter.
    const field = target('ha-input:nth-of-type(1)', { within: SUBSCRIBE });
    await waitFor(ctx, field, 'Wait for the event to listen to', 20_000);
    await type(ctx, field, event, `Listen to ${event}`);
    await press(ctx, target('ha-button', { text: 'Start listening', within: SUBSCRIBE }), 'Press Start listening');
    const listening = await appears(ctx, target('ha-button', { text: 'Stop listening', within: SUBSCRIBE }), 'Wait for it to listen', 10_000);
    return { listening };
  },

  async fireEvent(ctx: VerbContext, body?: { event?: string }): Promise<{ fired: boolean }> {
    const { event } = need('fireEvent', body, 'event');
    const tag = runTag();
    ctx.state.set('firedEvent', JSON.stringify({ event, tag }));
    const typeField = target('div.inputs > ha-input', { within: EVENTS });
    await waitFor(ctx, typeField, 'Wait for the Event type field');
    await type(ctx, typeField, event, `Event type ${event}`);
    const data = target('.cm-content', { within: '.code-editor' });
    await press(ctx, data, 'Click into the event data');
    // A per-run marker in the data: the instance is shared, so this run's
    // event is the one that carries it.
    await paste(ctx, data, `fired_by: bdd-${tag}\n`, 'Add event data marking this run');
    await press(ctx, target('ha-button', { text: 'Fire event', within: EVENTS }), 'Press Fire event');
    return { fired: true };
  },

  async eventHeard(ctx: VerbContext, body?: { event?: string }): Promise<{ heard: boolean; type: boolean }> {
    const { event } = need('eventHeard', body, 'event');
    const fired = JSON.parse(remembered(ctx, 'firedEvent', 'fired event')) as { event: string; tag: string };
    const watch = await until<{ text: string }>(
      ctx,
      `(ha) => {
        const card = ha.deepAll('${SUBSCRIBE}')[0];
        const text = card ? ha.deepAll('ha-code-editor', card).map((e) => String(e.value || '')).join('\\n') : '';
        return { done: text.includes(${JSON.stringify(`bdd-${fired.tag}`)}), text: text.slice(0, 400) };
      }`,
      `Wait for ${event} among the events heard`,
      10_000,
    );
    await capture(ctx, 'Events heard');
    const text = watch.data?.text ?? '';
    return { heard: watch.satisfied, type: new RegExp(`event_type:\\s*${event}\\b`).test(text) };
  },

  // --- The YAML configuration, edited by hand ---

  // The automation lands in automations.yaml the way a person's editor puts
  // it there: written, not yet loaded. A run that stopped early may have left
  // it loaded, so that is cleared first; the reload under test must be what
  // brings it in. Writing the file replaces whatever automations an earlier
  // scenario left on this instance.
  async addYamlAutomation(ctx: VerbContext, body?: { name?: string }): Promise<{ downloader: boolean; placed: boolean; loadedBeforeReload: boolean }> {
    const name = yamlAutomation(body?.name);
    const downloader = await setUpDownloader(ctx);
    if ((await automationShown(ctx, name, 3_000)).state !== null) await deleteYamlAutomation(ctx);
    const placed = await placeConfigFile(ctx, 'config-automations-hallway', 'automations.yaml');
    const before = await automationShown(ctx, name, 2_000);
    ctx.state.set('yamlAutomation', name);
    return { downloader: downloader.ready, placed: placed.placed, loadedBeforeReload: before.listed || before.state !== null };
  },

  async checkConfiguration(ctx: VerbContext): Promise<{ checked: boolean }> {
    const check = await checkConfigurationNow(ctx);
    ctx.state.set('configCheck', JSON.stringify(check));
    return { checked: check.headline !== '' };
  },

  async configurationValid(ctx: VerbContext): Promise<{ valid: boolean; headline: string }> {
    const check = lastCheck(ctx);
    await capture(ctx, 'The configuration check');
    return { valid: check.valid, headline: check.headline };
  },

  // HA's answer to a broken file names the file and the line, with the
  // parser's complaint.
  async toldWhatIsWrong(ctx: VerbContext): Promise<{ invalid: boolean; namesFile: boolean; namesLine: boolean; headline: string; details: string }> {
    const check = lastCheck(ctx);
    await capture(ctx, 'The configuration check');
    return {
      invalid: !check.valid && /invalid/i.test(check.headline),
      namesFile: check.details.includes('automations.yaml'),
      namesLine: /line \d+/.test(check.details),
      headline: check.headline,
      details: check.details.slice(0, 400),
    };
  },

  async reloadAutomations(ctx: VerbContext): Promise<{ reloaded: boolean }> {
    return { reloaded: await reloadAutomationsFromTools(ctx) };
  },

  async automationInList(ctx: VerbContext, body?: { name?: string }): Promise<{ listed: boolean }> {
    const name = yamlAutomation(body?.name);
    const seen = await automationShown(ctx, name, 15_000);
    return { listed: seen.listed && seen.loaded };
  },

  async automationNotInList(ctx: VerbContext, body?: { name?: string }): Promise<{ absent: boolean }> {
    const name = yamlAutomation(body?.name);
    const seen = await automationShown(ctx, name, 2_000);
    return { absent: !seen.listed && seen.state === null };
  },

  // A typo a person might make: an unclosed bracket in automations.yaml.
  async breakYaml(ctx: VerbContext): Promise<{ placed: boolean }> {
    remembered(ctx, 'yamlAutomation', 'hand-written automation');
    return { placed: (await placeConfigFile(ctx, 'config-automations-hallway-typo', 'automations.yaml')).placed };
  },

  // Deletes the automation (which also puts a broken automations.yaml right)
  // and removes Downloader: the instance is left as the scenario found it.
  async takeYamlAutomationOut(ctx: VerbContext, body?: { name?: string }): Promise<{ deleted: boolean; downloaderRemoved: boolean }> {
    yamlAutomation(body?.name);
    const deleted = await deleteYamlAutomation(ctx);
    const downloaderRemoved = await removeDownloader(ctx);
    return { deleted, downloaderRemoved };
  },

  // --- Assist ---

  async parseSentence(ctx: VerbContext, body?: { sentence?: string }): Promise<{ parsed: boolean }> {
    const { sentence } = need('parseSentence', body, 'sentence');
    await goto(ctx, '/config/tools/assist', 'Open Tools > Assist');
    const box = target('ha-textarea', { within: ASSIST });
    await waitFor(ctx, box, 'Wait for the sentences box', 20_000);
    await type(ctx, box, sentence, `Type "${sentence}"`);
    await press(ctx, target('ha-button', { text: 'Parse sentences', within: ASSIST }), 'Press Parse sentences');
    const parsed = await appears(ctx, target('ha-card.result', { textIncludes: sentence, within: ASSIST }), 'Wait for the result', 15_000);
    ctx.state.set('assistSentence', sentence);
    return { parsed };
  },

  async assistResult(ctx: VerbContext, body?: { entity?: string }): Promise<{ matched: boolean; intent: string | null; targetsEntity: boolean; noMatchShown: boolean }> {
    const sentence = remembered(ctx, 'assistSentence', 'parsed sentence');
    const entityId = body?.entity ? await entityIdFor(ctx, body.entity, 'light') : null;
    const result = await read<{ matched: boolean; yaml: string; noMatch: boolean }>(
      ctx,
      `(ha) => {
        const tool = ha.deepAll('${ASSIST}')[0];
        const card = (tool ? ha.deepAll('ha-card.result', tool) : []).filter(ha.visible).find((c) => ha.text(c).includes(${JSON.stringify(sentence)}));
        if (!card) return { matched: false, yaml: '', noMatch: false };
        const yaml = ha.deepAll('ha-code-editor', card).map((e) => String(e.value || '')).join('\\n');
        const noMatch = ha.deepAll('ha-alert[alert-type="error"]', card).some((a) => /No intent matched/.test(ha.text(a)));
        return { matched: yaml !== '', yaml, noMatch };
      }`,
      'Read how Assist understood it',
    );
    await capture(ctx, 'How Assist understood it');
    const intent = /intent:\s*\n?\s*name:\s*(\S+)/.exec(result.yaml)?.[1] ?? null;
    return { matched: result.matched, intent, targetsEntity: entityId !== null && result.yaml.includes(entityId), noMatchShown: result.noMatch };
  },
};

export const verbsMeta = {
  openFromSettings: { title: 'Open Tools from Settings' },
  toolsEntry: { title: 'Check what the Tools entry is called' },
  lookUpState: { title: "Look up an entity's state in Tools" },
  stateShown: { title: 'Read an entity row in Tools > States' },
  currentState: { title: "Read an entity's current state in Tools > States" },
  setStateTemporarily: { title: 'Set a state in Tools > States' },
  pickAction: { title: 'Pick an action in Tools > Actions' },
  chooseTarget: { title: "Choose the action's target" },
  setField: { title: 'Fill in an action field' },
  perform: { title: 'Perform the action' },
  actionRan: { title: 'Check the action ran' },
  switchActionToYaml: { title: 'Switch the action to YAML' },
  yamlShows: { title: 'Read the action YAML' },
  typeTemplate: { title: 'Type a template' },
  templateResult: { title: 'Read the template result' },
  setFanRunning: { title: 'Turn a fan on or off from its dialog' },
  listenForEvents: { title: 'Listen for events' },
  fireEvent: { title: 'Fire an event' },
  eventHeard: { title: 'Check the event was heard' },
  addYamlAutomation: { title: 'Write an automation into automations.yaml by hand' },
  checkConfiguration: { title: 'Check the configuration in Tools > YAML' },
  configurationValid: { title: 'Read whether the configuration is valid' },
  toldWhatIsWrong: { title: 'Read what is wrong with the configuration' },
  reloadAutomations: { title: 'Reload automations from Tools > YAML' },
  automationInList: { title: 'Find the automation in the list' },
  automationNotInList: { title: 'Check the automation is not in the list' },
  breakYaml: { title: 'Make a typo in automations.yaml' },
  takeYamlAutomationOut: { title: 'Take the hand-written automation out again' },
  parseSentence: { title: 'Parse a sentence with Assist' },
  assistResult: { title: 'Read how Assist understood it' },
};

export type { HaUiAction };
