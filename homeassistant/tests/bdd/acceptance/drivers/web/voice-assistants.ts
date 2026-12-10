import { randomBytes } from 'node:crypto';

import type { JsonObject, VerbContext } from '@sageox/attest';

import { addOllamaService, ensureOllama } from './ai.js';
import { askAssist } from './assist-dialog.js';
import { homePort, mockHardware, startIntegration } from './connectivity.js';
import { capture, goto, observe, press, read, target, type, until, waitFor } from './home.js';

// Settings > Voice assistants: the assistants the household talks to, which
// devices Assist may control and the nicknames it knows them by, and the debug
// view that shows how Assist understood each sentence.

const ASSISTANTS_PATH = '/config/voice-assistants/assistants';
const EXPOSE_PATH = '/config/voice-assistants/expose';
const ASSISTANT_LIST = 'assist-pref';
const ASSISTANT_DIALOG = 'dialog-voice-assistant-pipeline-detail';
const EXPOSE_PAGE = 'ha-config-voice-assistants-expose';
const EXPOSE_DIALOG = 'dialog-expose-entity';
const VOICE_SETTINGS = 'dialog-voice-settings';
const DEBUG_PAGE = 'assist-pipeline-debug';
// The search fields sit beside checkboxes; only the checkbox inputs are typed.
const SEARCH_FIELD = 'input:not([type="checkbox"])';

// A short random tag keeps names unique per run: `ready` outlives one
// scenario, and an assistant left by an earlier run must never be the one a
// later step finds.
function unique(name: string): string {
  return `${name} ${randomBytes(2).toString('hex')}`;
}

function need(verb: string, body: Record<string, unknown> | undefined, ...keys: string[]): Record<string, string> {
  for (const key of keys) {
    if (typeof body?.[key] !== 'string' || body[key] === '') throw new Error(`${verb} needs ${keys.join(', ')}`);
  }
  return body as Record<string, string>;
}

/** The exact assistant this scenario created: the step's name plus its per-run tag. */
function createdAssistant(base: string, created: string | undefined): string {
  if (created && created.startsWith(`${base} `)) return created;
  throw new Error(`No assistant named "${base}" was created in this scenario`);
}

interface AssistantRow extends JsonObject {
  name: string;
  language: string;
  id: string;
}

// Page-side: the assistants listed under Settings > Voice assistants.
const ASSISTANT_ROWS = `(ha) => {
  const list = ha.deepAll('${ASSISTANT_LIST}')[0];
  const rows = list ? ha.deepAll('ha-list-item-button', list).filter(ha.visible) : [];
  const text = (row, slot) => { const el = row.querySelector('[slot="' + slot + '"]'); return el ? ha.text(el) : ''; };
  return { done: rows.length > 0, rows: rows.map((row) => ({ name: text(row, 'headline'), language: text(row, 'supporting-text'), id: row.id })) };
}`;

async function assistantRows(ctx: VerbContext, label: string): Promise<AssistantRow[]> {
  const seen = await until<{ rows: AssistantRow[] }>(ctx, ASSISTANT_ROWS, label, 10_000);
  return seen.data?.rows ?? [];
}

/** Settings > Voice assistants > Expose, filtered to one device by its search box. */
async function exposeTableFor(ctx: VerbContext, device: string): Promise<{ exposed: boolean; row: string }> {
  await goto(ctx, EXPOSE_PATH, 'Open Voice assistants > Expose');
  const search = target(SEARCH_FIELD, { within: EXPOSE_PAGE });
  await waitFor(ctx, search, 'Wait for the list of exposed devices');
  await type(ctx, search, device, `Search for ${device}`);
  return exposeRow(ctx, device);
}

/** The filtered row for one device, read in place (no navigation). */
async function exposeRow(ctx: VerbContext, device: string, want: 'listed' | 'gone' | 'any' = 'any', timeoutMs = 3_000) {
  const seen = await until<{ exposed: boolean; row: string }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('${EXPOSE_PAGE}')[0];
      const rows = page ? ha.deepAll('div.mdc-data-table__row', page).filter(ha.visible) : [];
      const row = rows.find((r) => ha.deepAll('button.row-button', r).some((b) => ha.text(b) === ${JSON.stringify(device)}));
      const exposed = !!row;
      return { done: ${JSON.stringify(want)} === 'any' || (${JSON.stringify(want)} === 'listed') === exposed, exposed, row: row ? row.innerText.replace(/\\s+/g, ' ').trim() : '' };
    }`,
    `Look for ${device} among the exposed devices`,
    timeoutMs,
  );
  return { exposed: seen.data?.exposed === true, row: seen.data?.row ?? '' };
}

async function openVoiceSettings(ctx: VerbContext, device: string) {
  await press(ctx, target('button.row-button', { text: device, within: EXPOSE_PAGE }), `Open ${device}'s voice settings`);
  await waitFor(ctx, target('h3.header', { text: 'Aliases', within: VOICE_SETTINGS }), `Wait for ${device}'s voice settings`);
}

async function closeVoiceSettings(ctx: VerbContext) {
  await press(ctx, target('button[aria-label="Close"]', { within: VOICE_SETTINGS }), 'Close the voice settings');
}

/** Page-side: the aliases typed in the open voice settings dialog. */
async function aliasesShown(ctx: VerbContext): Promise<string[]> {
  const { aliases } = await read<{ aliases: string[] }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('${VOICE_SETTINGS}')[0];
      const multi = dialog ? ha.deepAll('ha-input-multi', dialog)[0] : undefined;
      const inputs = multi ? ha.deepAll('input', multi).filter(ha.visible) : [];
      return { aliases: inputs.map((input) => input.value) };
    }`,
    'Read the nicknames',
  );
  return aliases;
}

// The debug view: one run shown at a time, newest first, with an "Older run"
// arrow. Page-side read of the run on screen.
const SHOWN_RUN = `(ha) => {
  const page = ha.deepAll('${DEBUG_PAGE}')[0];
  const run = page ? ha.deepAll('assist-render-pipeline-run', page)[0] : undefined;
  const root = run && run.shadowRoot;
  const messages = root ? [...root.querySelectorAll('.messages')].map((m) => m.innerText.replace(/\\s+/g, ' ').trim()).join(' ') : '';
  const rows = root ? [...root.querySelectorAll('.row')].map((row) => [...row.children].map((c) => c.innerText.trim())) : [];
  const value = (label) => { const row = rows.find((r) => r[0] === label); return row ? row[1] : null; };
  const select = page ? ha.deepAll('select', page)[0] : undefined;
  const older = page ? ha.deepAll('button[aria-label="Older run"]', page)[0] : undefined;
  return {
    done: !!run && messages !== '',
    runId: select ? select.value : '',
    runs: select ? select.options.length : 0,
    messages,
    responseType: value('Response type'),
    errorCode: value('Error code'),
    canGoOlder: !!older && !ha.disabled(older),
  };
}`;

interface ShownRun extends JsonObject {
  done: boolean;
  runId: string;
  runs: number;
  messages: string;
  responseType: string | null;
  errorCode: string | null;
  canGoOlder: boolean;
}

async function shownRun(ctx: VerbContext, label: string, previous: string | null = null): Promise<ShownRun | null> {
  const project = previous === null ? SHOWN_RUN : `(ha) => { const r = (${SHOWN_RUN})(ha); return { ...r, done: r.done && r.runId !== ${JSON.stringify(previous)} }; }`;
  const seen = await until<ShownRun>(ctx, project, label, 10_000);
  return seen.data;
}

/**
 * Step back through the debug view's runs until the one where this sentence
 * was said is on screen. The view keeps the latest runs per assistant (10 on
 * 2026.11), so the search is bounded.
 */
async function showRunFor(ctx: VerbContext, sentence: string): Promise<{ found: boolean; stepsBack: number; run: ShownRun | null }> {
  let run = await shownRun(ctx, 'Read the newest run');
  for (let steps = 0; run && steps <= run.runs; steps += 1) {
    if (run.messages.includes(sentence)) return { found: true, stepsBack: steps, run };
    if (!run.canGoOlder) break;
    await press(ctx, target('button[aria-label="Older run"]', { within: DEBUG_PAGE }), 'Show the older run');
    run = await shownRun(ctx, 'Wait for the older run', run.runId);
  }
  return { found: false, stepsBack: -1, run };
}

// --- Voice device helpers --------------------------------------------------------

const VOICE_DEVICE = 'Voice device';
const FLOW = 'dialog-data-entry-flow';
// The voice services beside Home Assistant: [name HA gives the entry, host, port, entity it creates].
const VOICE_SERVICES: [string, string, string, string][] = [
  ['openWakeWord', 'openwakeword', '10400', 'wake_word.openwakeword'],
  ['faster-whisper', 'whisper', '10300', 'stt.faster_whisper'],
];

async function entityExists(ctx: VerbContext, entityId: string, timeoutMs: number): Promise<boolean> {
  const seen = await observe(ctx, '/api/states', `(states) => ({ done: states.some((s) => s.entity_id === ${JSON.stringify(entityId)} && s.state !== 'unavailable') })`, `Is ${entityId} there?`, timeoutMs);
  return seen.satisfied;
}

/** Add a Wyoming service or device by its address; returns once the flow's success screen is closed. */
async function addWyoming(ctx: VerbContext, host: string, port: string, title: string): Promise<void> {
  await startIntegration(ctx, 'Wyoming', 'Wyoming Protocol');
  const hostField = target('input[name="host"]', { within: FLOW });
  await waitFor(ctx, hostField, 'Wait for the Wyoming address form');
  await type(ctx, hostField, host, `Enter the host "${host}"`);
  // The port is a number field with no name attribute; it is the form's only one.
  await type(ctx, target('input[type="number"]', { within: FLOW }), port, `Enter the port ${port}`);
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Submit', within: FLOW }), 'Press Submit');
  // A service ends on the usual success screen. A voice device skips it: HA
  // closes the setup and opens its voice setup wizard straight away.
  const next = await until<{ finish: boolean; wizard: boolean }>(
    ctx,
    `(ha) => {
      const flow = ha.deepAll('${FLOW}')[0];
      const finish = !!flow && ha.deepAll('ha-button[slot="primaryAction"]', flow).some((b) => ha.visible(b) && /inish/.test(ha.text(b)));
      // The wizard draws its dialog only while it is open (HA keeps the element).
      const wizard = ha.deepAll('ha-voice-assistant-setup-dialog').some((d) => !!d.shadowRoot && !!d.shadowRoot.querySelector('ha-dialog'));
      return { done: finish || wizard, finish, wizard };
    }`,
    `Wait for ${title} to be added`,
    30_000,
  );
  await capture(ctx, `${title} added`);
  if (!next.satisfied) throw new Error(`${title} was not added: neither a success screen nor the voice setup wizard showed`);
  // The success screen draws for a moment before a voice device's wizard
  // replaces it, so the wizard is looked for first. The scenario sets the
  // device up from Voice assistants instead: the next page it opens leaves
  // the wizard, as a person going straight to Settings does.
  const wizard = await until<{ open: boolean }>(
    ctx,
    `(ha) => { const open = ha.deepAll('ha-voice-assistant-setup-dialog').some((d) => !!d.shadowRoot && !!d.shadowRoot.querySelector('ha-dialog')); return { done: open, open }; }`,
    'Did the voice setup wizard open?',
    next.data?.wizard ? 5_000 : 3_000,
  );
  if (wizard.satisfied) {
    await capture(ctx, 'Home Assistant offers its voice setup wizard');
    return;
  }
  await press(ctx, target('ha-button[slot="primaryAction"]', { textIncludes: 'inish', within: FLOW }), `Finish adding ${title}`);
}

/** Whether Home Assistant has a Wyoming entry with this title. */
async function wyomingEntry(ctx: VerbContext, title: string): Promise<boolean> {
  await goto(ctx, '/config/integrations/integration/wyoming', 'Open the Wyoming Protocol integration');
  const seen = await until<{ found: boolean }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('ha-config-integration-page')[0];
      const rows = page ? ha.deepAll('ha-config-entry-row', page).filter(ha.visible) : [];
      const ready = !!page && ha.deepAll('hass-subpage', page).length > 0;
      const found = rows.some((r) => r.shadowRoot && r.shadowRoot.textContent.includes(${JSON.stringify(title)}));
      return { done: ready, found };
    }`,
    `Look for ${title} among the Wyoming entries`,
    10_000,
  );
  return seen.data?.found === true;
}

/** The entry row's own menu (⋮) > Delete > confirm. */
async function deleteWyomingEntry(ctx: VerbContext, title: string): Promise<void> {
  const mark = `attest-delete-${randomBytes(3).toString('hex')}`;
  const { found } = await read<{ found: number }>(
    ctx,
    `(ha) => {
      const rows = ha.deepAll('ha-config-entry-row').filter((r) => ha.visible(r) && r.shadowRoot && r.shadowRoot.textContent.includes(${JSON.stringify(title)}));
      const buttons = rows.map((r) => r.shadowRoot.querySelector('ha-dropdown[slot="end"] > ha-icon-button')).filter(Boolean);
      if (buttons.length === 1) buttons[0].setAttribute('data-attest-press', ${JSON.stringify(mark)});
      return { found: buttons.length };
    }`,
    `Find the menu of ${title}`,
  );
  if (found !== 1) throw new Error(`Expected one "${title}" entry with a menu, found ${found}`);
  await press(ctx, target(`[data-attest-press="${mark}"]`), `Open the menu of ${title}`);
  await press(ctx, target('ha-dropdown-item[value="delete"]'), `Choose Delete`);
  const confirm = target('ha-button', { text: 'Delete', within: 'dialog-box' });
  await waitFor(ctx, confirm, `Wait for "Delete ${title}?"`);
  await press(ctx, confirm, `Confirm deleting ${title}`);
  await until(ctx, `(ha) => ({ done: !ha.deepAll('ha-config-entry-row').some((r) => ha.visible(r) && r.shadowRoot && r.shadowRoot.textContent.includes(${JSON.stringify(title)})) })`, `Wait for ${title} to be gone`, 15_000);
}

/** An ha-select drawn by `host`: open it, choose by the option's label. */
async function chooseIn(ctx: VerbContext, host: string, label: string, what: string): Promise<void> {
  // The select sits in the host's shadow tree; mark it to aim at it (the
  // mark changes nothing a person sees), as backups.ts does.
  const mark = `attest-select-${randomBytes(3).toString('hex')}`;
  const seen = await until<{ found: boolean }>(
    ctx,
    `(ha) => {
      const owner = ha.deepAll(${JSON.stringify(host)}).find(ha.visible);
      const select = owner ? ha.deepAll('ha-select', owner).find(ha.visible) : undefined;
      if (select) select.setAttribute('data-attest-select', ${JSON.stringify(mark)});
      return { done: !!select, found: !!select };
    }`,
    `Find ${what}`,
    10_000,
  );
  if (!seen.satisfied) throw new Error(`No choice for ${what}`);
  await press(ctx, target('ha-picker-field', { within: `[data-attest-select="${mark}"]` }), `Open ${what}`);
  await press(ctx, target('ha-dropdown-item', { text: label, within: `[data-attest-select="${mark}"]` }), `Choose ${label} for ${what}`);
}

/** A select entity row on a device page, by the entity's name. */
async function chooseRowOption(ctx: VerbContext, rowName: string, option: string): Promise<void> {
  const mark = `attest-row-${randomBytes(3).toString('hex')}`;
  const { found } = await read<{ found: number }>(
    ctx,
    `(ha) => {
      // The row's words live in its select's label, inside shadow trees.
      const rows = ha.deepAll('hui-select-entity-row').filter((r) => ha.visible(r) && ha.deepAll('ha-select', r).some((sel) => sel.label === ${JSON.stringify(rowName)}));
      if (rows.length === 1) rows[0].setAttribute('data-attest-row', ${JSON.stringify(mark)});
      return { found: rows.length };
    }`,
    `Find the ${rowName} choice`,
  );
  if (found !== 1) throw new Error(`Expected one "${rowName}" choice on the device page, found ${found}`);
  await press(ctx, target('ha-picker-field', { within: `[data-attest-row="${mark}"]` }), `Open ${rowName}`);
  await press(ctx, target('ha-dropdown-item', { text: option, within: `[data-attest-row="${mark}"]` }), `Choose ${option}`);
}

async function deviceNamed(ctx: VerbContext, name: string): Promise<string> {
  const seen = await until<{ id: string | null }>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant')?.hass;
      const found = hass ? Object.values(hass.devices).filter((d) => (d.name_by_user || d.name) === ${JSON.stringify(name)}) : [];
      return { done: found.length === 1, id: found.length === 1 ? found[0].id : null };
    }`,
    `Find the ${name}`,
    15_000,
  );
  if (!seen.data?.id) throw new Error(`No single device named "${name}"`);
  return seen.data.id;
}

/** REST-side: the state HA reports for the one entity with this friendly name. */
function stateIs(name: string, wanted: string): string {
  return `(states) => {
    const found = states.filter((s) => s.attributes && s.attributes.friendly_name === ${JSON.stringify(name)});
    return { done: found.length === 1 && found[0].state === ${JSON.stringify(wanted)}, state: found.length === 1 ? found[0].state : null };
  }`;
}

export const verbs = {
  // Settings > Voice assistants > Add assistant: a name and a language, the
  // rest left as HA suggests. Returns the exact name with its per-run tag.
  async createAssistant(ctx: VerbContext, body?: { name?: string; language?: string }) {
    const { name, language } = need('createAssistant', body, 'name', 'language');
    const named = unique(name);
    await goto(ctx, ASSISTANTS_PATH, 'Open Settings > Voice assistants');
    await press(ctx, target('ha-button', { text: 'Add assistant', within: ASSISTANT_LIST }), 'Press Add assistant');
    const nameField = target('input', { within: 'assist-pipeline-detail-config' });
    await waitFor(ctx, nameField, 'Wait for the new assistant form');
    await type(ctx, nameField, named, 'Name the assistant');
    await press(ctx, target('ha-language-picker', { within: 'assist-pipeline-detail-config' }), 'Open the language list');
    await press(ctx, target('ha-list-item-option', { text: language }), `Choose ${language}`);
    await waitFor(ctx, target('ha-combo-box-item', { textIncludes: language, within: 'assist-pipeline-detail-config' }), `Wait for ${language} to be chosen`);
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: ASSISTANT_DIALOG }), 'Press Create');
    await waitFor(ctx, target('span[slot="headline"]', { text: named, within: ASSISTANT_LIST }), `Wait for "${named}" in the list`);
    const row = (await assistantRows(ctx, 'Read the assistants')).find((entry) => entry.name === named);
    return { name: named, created: !!row, language: row?.language ?? null };
  },

  // --- A voice device with a wake word -----------------------------------------
  //
  // The device is a mock Wyoming satellite (ha/sidecars/voice_device.py), one
  // per Home Assistant instance at voice-device:<its port>. It streams its
  // microphone to Home Assistant all the time; Home Assistant listens for the
  // wake word its assistant has, then Whisper (speech-to-text) and the local
  // intents carry out the command. The person speaks on the mock-hardware page.

  // The device exists on the network and is not in Home Assistant yet: a
  // leftover from an earlier run on this instance is removed first.
  async voiceDeviceOnNetwork(ctx: VerbContext) {
    const device = await mockHardware(ctx, `voice/${homePort(ctx)}/devices`, 'Check the voice device is on the network');
    await capture(ctx, 'The voice device is on the network');
    const leftover = await wyomingEntry(ctx, VOICE_DEVICE);
    if (leftover) await deleteWyomingEntry(ctx, VOICE_DEVICE);
    const gone = !(await wyomingEntry(ctx, VOICE_DEVICE));
    return { onNetwork: device.ok, removedLeftover: leftover, notYetAdded: gone };
  },

  // openWakeWord and Whisper, each a Wyoming service Home Assistant adds by
  // its address. Skipped when this instance already has them.
  async voiceServices(ctx: VerbContext) {
    const results: Record<string, boolean> = {};
    for (const [name, host, port, entity] of VOICE_SERVICES) {
      const present = await entityExists(ctx, entity, 1_000);
      if (!present) await addWyoming(ctx, host, port, name);
      results[name] = await entityExists(ctx, entity, 30_000);
    }
    return { wakeWord: results.openWakeWord === true, speechToText: results['faster-whisper'] === true };
  },

  // The lights tile's own toggle, pressed only if the light is on.
  async lightOffBeforeSpeaking(ctx: VerbContext, body?: { light?: string }) {
    const { light } = need('lightOffBeforeSpeaking', body, 'light');
    await goto(ctx, '/light', 'Open the Lights dashboard');
    const toggle = target(`[aria-label="Toggle ${light}"]`);
    await waitFor(ctx, toggle, `Wait for ${light}`, 20_000);
    const already = await observe(ctx, '/api/states', stateIs(light, 'off'), `Is ${light} already off?`, 1_000);
    if (!already.satisfied) await press(ctx, toggle, `Switch ${light} off`);
    const off = await observe(ctx, '/api/states', stateIs(light, 'off'), `Wait for ${light} to be off`, 15_000);
    await capture(ctx, `${light} is off`);
    return { light, off: off.satisfied };
  },

  // Add the device (Wyoming Protocol, its address), then give it an
  // assistant of its own that listens for the chosen wake word and
  // understands speech with Whisper.
  async addVoiceDevice(ctx: VerbContext, body?: { wakeWord?: string }) {
    const wakeWord = body?.wakeWord ?? 'Okay Nabu';
    await addWyoming(ctx, 'voice-device', String(homePort(ctx)), VOICE_DEVICE);
    const named = unique(`${VOICE_DEVICE} assistant`);
    await goto(ctx, ASSISTANTS_PATH, 'Open Settings > Voice assistants');
    await press(ctx, target('ha-button', { text: 'Add assistant', within: ASSISTANT_LIST }), 'Press Add assistant');
    const nameField = target('input', { within: 'assist-pipeline-detail-config' });
    await waitFor(ctx, nameField, 'Wait for the new assistant form');
    await type(ctx, nameField, named, 'Name the assistant');
    await chooseIn(ctx, 'assist-pipeline-detail-stt', 'faster-whisper', 'the speech-to-text');
    await press(ctx, target('ha-icon-button', { within: 'ha-dropdown[slot="headerActionItems"]' }), 'Open the assistant menu');
    await press(ctx, target('ha-dropdown-item[value="show_wake_word"]'), 'Choose Add streaming wake word');
    const engine = target('ha-combo-box-item', { within: 'assist-pipeline-detail-wakeword' });
    await waitFor(ctx, engine, 'Wait for the wake word settings');
    await press(ctx, engine, 'Open the wake word engines');
    const search = target('input', { within: 'ha-picker-combo-box' });
    await waitFor(ctx, search, 'Wait for the engine search');
    await type(ctx, search, 'openwakeword', 'Search for openWakeWord');
    // HA names the engine after its Wyoming service, in lower case.
    await press(ctx, target('ha-list-item-option', { textIncludes: 'openwakeword' }), 'Choose openWakeWord');
    await chooseIn(ctx, 'assist-pipeline-detail-wakeword', wakeWord, 'the wake word');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: ASSISTANT_DIALOG }), 'Press Create');
    await waitFor(ctx, target('span[slot="headline"]', { text: named, within: ASSISTANT_LIST }), `Wait for "${named}" in the list`);
    // The device's own "Assistant" choice, on its page.
    const deviceId = await deviceNamed(ctx, VOICE_DEVICE);
    // Closing the assistant dialog makes HA go back in history, which can land
    // after this navigation started; go again if the page went back.
    const devicePath = `/config/devices/device/${deviceId}`;
    await goto(ctx, devicePath, `Open the ${VOICE_DEVICE}`);
    const stayed = await until(ctx, `() => ({ done: location.pathname === ${JSON.stringify(devicePath)} })`, `Stay on the ${VOICE_DEVICE}'s page`, 3_000);
    if (!stayed.satisfied) {
      await goto(ctx, devicePath, `Open the ${VOICE_DEVICE} (again: the page went back)`);
    }
    await waitFor(ctx, target('ha-picker-field', { within: 'hui-select-entity-row' }), "Wait for the device's settings", 20_000);
    await chooseRowOption(ctx, 'Assistant', named);
    const chosen = await observe(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((x) => x.entity_id.startsWith('select.') && x.attributes.friendly_name === ${JSON.stringify(`${VOICE_DEVICE} Assistant`)}); return { done: !!s && s.state === ${JSON.stringify(named)}, state: s ? s.state : null }; }`,
      'Wait for the device to use its assistant',
      10_000,
    );
    await capture(ctx, `The ${VOICE_DEVICE} listens for "${wakeWord}"`);
    return { assistant: named, wakeWord, added: true, assistantChosen: chosen.satisfied };
  },

  // Speak on the mock-hardware page: the wake word, then the command. The
  // page answers once the device has played it all into its microphone.
  async speakToVoiceDevice(ctx: VerbContext, body?: { light?: string }) {
    const { light } = need('speakToVoiceDevice', body, 'light');
    const said = await mockHardware(ctx, `voice/${homePort(ctx)}/speak?text=${encodeURIComponent(`turn on the ${light.toLowerCase()}`)}`, `Say the wake word, then "turn on the ${light}"`);
    await capture(ctx, 'What the voice device heard');
    return { heard: said.ok, said: (said.body?.said as string | undefined) ?? '' };
  },

  // An assistant whose conversation agent is the household's local AI
  // (Ollama, ha/sidecars/ollama) with control of the home. "Prefer handling
  // commands locally" is turned off: an AI-powered assistant answers
  // everything itself, which is what lets it show its steps.
  async createAiAssistant(ctx: VerbContext, body?: { name?: string }) {
    const { name } = need('createAiAssistant', body, 'name');
    const named = unique(name);
    const ollama = await ensureOllama(ctx);
    const agent = await addOllamaService(ctx, 'conversation agent', named, true);
    await goto(ctx, ASSISTANTS_PATH, 'Open Settings > Voice assistants');
    await press(ctx, target('ha-button', { text: 'Add assistant', within: ASSISTANT_LIST }), 'Press Add assistant');
    const nameField = target('input', { within: 'assist-pipeline-detail-config' });
    await waitFor(ctx, nameField, 'Wait for the new assistant form');
    await type(ctx, nameField, named, 'Name the assistant');
    await press(ctx, target('ha-select', { within: 'assist-pipeline-detail-conversation' }), 'Open the conversation agents');
    await press(ctx, target('ha-dropdown-item', { text: named }), `Choose the conversation agent "${named}"`);
    const preferLocal = target('ha-switch', { within: 'assist-pipeline-detail-conversation' });
    await waitFor(ctx, preferLocal, 'Wait for "Prefer handling commands locally"');
    const { on } = await read<{ on: boolean }>(
      ctx,
      `(ha) => { const s = ha.deepAll('ha-switch', ha.deepAll('assist-pipeline-detail-conversation')[0] ?? document).find(ha.visible); return { on: !!s && s.checked === true }; }`,
      'Read "Prefer handling commands locally"',
    );
    if (on) await press(ctx, preferLocal, 'Turn off "Prefer handling commands locally"');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: ASSISTANT_DIALOG }), 'Press Create');
    await waitFor(ctx, target('span[slot="headline"]', { text: named, within: ASSISTANT_LIST }), `Wait for "${named}" in the list`);
    const row = (await assistantRows(ctx, 'Read the assistants')).find((entry) => entry.name === named);
    return { name: named, ollama: ollama.setUp, agent, created: !!row };
  },

  // The assistant this scenario created, as the list shows it right now.
  // Reads in place, so it can follow a reload.
  async assistantListed(ctx: VerbContext, body?: { assistant?: string; created?: string }) {
    const { assistant } = need('assistantListed', body, 'assistant');
    const named = createdAssistant(assistant, body?.created);
    const rows = await assistantRows(ctx, 'Read the assistants');
    await capture(ctx, 'The list of assistants');
    const row = rows.find((entry) => entry.name === named);
    return { assistant: named, listed: !!row, language: row?.language ?? null };
  },

  // Close a valve from its own dialog (the open/close switch) so the scenario
  // starts from a known state whatever an earlier run left behind.
  async closeValve(ctx: VerbContext, body?: { valve?: string }) {
    const { valve } = need('closeValve', body, 'valve');
    const { ids } = await read<{ ids: string[] }>(
      ctx,
      `() => ({ ids: Object.values(document.querySelector('home-assistant')?.hass?.states ?? {})
        .filter((s) => s.entity_id.startsWith('valve.') && s.attributes.friendly_name === ${JSON.stringify(valve)}).map((s) => s.entity_id) })`,
      `Find the valve named ${valve}`,
    );
    if (ids.length !== 1) throw new Error(`Expected one valve named "${valve}", found ${ids.length}`);
    const control = target('ha-control-switch', { within: 'ha-state-control-valve-toggle' });
    await goto(ctx, `/home?more-info-entity-id=${encodeURIComponent(ids[0])}`, `Open ${valve}`);
    await waitFor(ctx, control, `Wait for ${valve}'s switch`);
    const already = await observe(ctx, '/api/states', stateIs(valve, 'closed'), `Is ${valve} already closed?`, 1_000);
    if (!already.satisfied) await press(ctx, control, `Close ${valve}`);
    const closed = await observe(ctx, '/api/states', stateIs(valve, 'closed'), `Wait for ${valve} to be closed`, 15_000);
    await capture(ctx, `${valve} is closed`);
    return { valve, closed: closed.satisfied };
  },

  // Expose entities > search > tick the device > "Expose 1 entity". A device a
  // crashed earlier run left exposed counts as exposed; nothing to press then.
  async expose(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('expose', body, 'device');
    const before = await exposeTableFor(ctx, device);
    if (!before.exposed) {
      await press(ctx, target('ha-button[slot="fab"]', { within: EXPOSE_PAGE }), 'Press Expose entities');
      const search = target(SEARCH_FIELD, { within: EXPOSE_DIALOG });
      await waitFor(ctx, search, 'Wait for the devices Assist cannot control yet');
      await type(ctx, search, device, `Search for ${device}`);
      await press(ctx, target('ha-check-list-item', { text: device, within: EXPOSE_DIALOG }), `Tick ${device}`);
      await press(ctx, target('ha-button[slot="primaryAction"]', { textIncludes: 'Expose 1', within: EXPOSE_DIALOG }), 'Press Expose 1 entity');
    }
    const after = await exposeRow(ctx, device, 'listed', 10_000);
    await capture(ctx, `${device} among the exposed devices`);
    return { device, alreadyExposed: before.exposed, exposed: after.exposed };
  },

  // The device's voice settings > Add alias, typed and then left (a click
  // elsewhere), which is when HA saves an alias.
  async nickname(ctx: VerbContext, body?: { device?: string; nickname?: string }) {
    const { device, nickname } = need('nickname', body, 'device', 'nickname');
    const table = await exposeTableFor(ctx, device);
    if (!table.exposed) throw new Error(`${device} is not exposed to Assist, so it has no voice settings to open`);
    await openVoiceSettings(ctx, device);
    const existing = await aliasesShown(ctx);
    if (!existing.includes(nickname)) {
      if (existing.length > 0) throw new Error(`${device} already has nicknames (${existing.join(', ')}); expected none before this step`);
      await press(ctx, target('ha-button', { text: 'Add alias', within: VOICE_SETTINGS }), 'Press Add alias');
      const field = target('input', { within: 'ha-input-multi' });
      await waitFor(ctx, field, 'Wait for the new nickname field');
      await type(ctx, field, nickname, `Type "${nickname}"`);
      await press(ctx, target('h3.header', { text: 'Aliases', within: VOICE_SETTINGS }), 'Click away so HA saves the nickname');
    }
    await capture(ctx, `${device} with the nickname "${nickname}"`);
    await closeVoiceSettings(ctx);
    return { device, nickname, typed: true };
  },

  // The Expose list shows each device's nicknames; read it in place, right
  // after the dialog closed, with no reload.
  async nicknameShown(ctx: VerbContext, body?: { device?: string; nickname?: string }) {
    const { device, nickname } = need('nicknameShown', body, 'device', 'nickname');
    const seen = await until<{ row: string }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('${EXPOSE_PAGE}')[0];
        const rows = page ? ha.deepAll('div.mdc-data-table__row', page).filter(ha.visible) : [];
        const row = rows.find((r) => ha.deepAll('button.row-button', r).some((b) => ha.text(b) === ${JSON.stringify(device)}));
        const text = row ? row.innerText.replace(/\\s+/g, ' ').trim() : '';
        return { done: text.includes(${JSON.stringify(nickname)}), row: text };
      }`,
      `Wait for "${nickname}" beside ${device}`,
      10_000,
    );
    await capture(ctx, `The nickname beside ${device}`);
    return { device, nickname, shown: seen.satisfied, row: seen.data?.row ?? '' };
  },

  // Put the device back the way the demo has it: no nicknames, not exposed.
  // The row's remove icon is the Expose list's own "stop exposing" control.
  async unexposeAndForget(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('unexposeAndForget', body, 'device');
    const table = await exposeTableFor(ctx, device);
    let nicknames = 0;
    if (table.exposed) {
      await openVoiceSettings(ctx, device);
      nicknames = (await aliasesShown(ctx)).length;
      for (let left = nicknames; left > 0; left -= 1) {
        await press(ctx, target('button[aria-label="Remove alias"]', { within: VOICE_SETTINGS }), 'Remove a nickname');
      }
      await closeVoiceSettings(ctx);
      await press(ctx, target('ha-icon-button', { within: 'div.mdc-data-table__row' }), `Stop exposing ${device}`);
    }
    const after = await exposeRow(ctx, device, 'gone', 10_000);
    await capture(ctx, `${device} no longer exposed`);
    return { device, nicknamesRemoved: nicknames, exposed: after.exposed };
  },

  // A sentence Assist could not act on, said through the Assist dialog.
  async misunderstood(ctx: VerbContext, body?: { sentence?: string }) {
    const { sentence } = need('misunderstood', body, 'sentence');
    const answer = await askAssist(ctx, sentence);
    return { sentence, ...answer };
  },

  // Settings > Voice assistants > the household's preferred assistant's menu >
  // Debug.
  async openDebug(ctx: VerbContext) {
    await goto(ctx, ASSISTANTS_PATH, 'Open Settings > Voice assistants');
    const rows = await assistantRows(ctx, 'Read the assistants');
    // The household's default assistant, the one the Assist button talks to;
    // on an install nobody changed it is "Home Assistant".
    const row = rows.find((entry) => entry.name === 'Home Assistant');
    if (!row) throw new Error('No "Home Assistant" assistant is listed');
    const within = `ha-list-item-button[id="${row.id}"]`;
    await press(ctx, target('ha-icon-button[slot="trigger"]', { within }), `Open the menu of "${row.name}"`);
    await press(ctx, target('ha-dropdown-item', { text: 'Debug', within }), 'Choose Debug');
    await waitFor(ctx, target('select', { within: DEBUG_PAGE }), 'Wait for the debug view', 15_000);
    return { assistant: row.name, opened: true };
  },

  async findRun(ctx: VerbContext, body?: { sentence?: string }) {
    const { sentence } = need('findRun', body, 'sentence');
    const result = await showRunFor(ctx, sentence);
    await capture(ctx, result.found ? `The run where "${sentence}" was said` : `No run for "${sentence}"`);
    return { sentence, found: result.found, stepsBack: result.stepsBack, runs: result.run?.runs ?? 0 };
  },

  // Show that run and keep it on screen for the next check.
  async openRun(ctx: VerbContext, body?: { sentence?: string }) {
    const { sentence } = need('openRun', body, 'sentence');
    const result = await showRunFor(ctx, sentence);
    await capture(ctx, `The run where "${sentence}" was said`);
    return { sentence, shown: result.found };
  },

  // What the debug view says about the run on screen: HA answered with an
  // error, and why (no_valid_targets, no_intent_match, ...).
  async notUnderstood(ctx: VerbContext) {
    const run = await shownRun(ctx, 'Read the run on screen');
    await capture(ctx, 'How Assist handled the sentence');
    return {
      responseType: run?.responseType ?? null,
      errorCode: run?.errorCode ?? null,
      notUnderstood: run?.responseType === 'error' && !!run?.errorCode,
    };
  },
};

export const verbsMeta = {
  createAiAssistant: { title: 'Set up an AI-powered assistant' },
  voiceDeviceOnNetwork: { title: 'Have a voice device on the network' },
  voiceServices: { title: 'Set up wake word and speech-to-text services' },
  lightOffBeforeSpeaking: { title: 'Switch a light off before speaking' },
  addVoiceDevice: { title: 'Add the voice device and choose its wake word' },
  speakToVoiceDevice: { title: 'Speak to the voice device' },
  createAssistant: { title: 'Add an assistant' },
  assistantListed: { title: 'Find the assistant in the list' },
  closeValve: { title: 'Close a valve' },
  expose: { title: 'Let Assist control a device' },
  nickname: { title: 'Give a device a nickname for Assist' },
  nicknameShown: { title: 'Check the nickname shows' },
  unexposeAndForget: { title: 'Stop exposing a device and remove its nicknames' },
  misunderstood: { title: 'Say something Assist cannot act on' },
  openDebug: { title: 'Open the assistant debug view' },
  findRun: { title: 'Find the sentence among recent runs' },
  openRun: { title: 'Show that run' },
  notUnderstood: { title: 'Read how Assist handled the sentence' },
};
