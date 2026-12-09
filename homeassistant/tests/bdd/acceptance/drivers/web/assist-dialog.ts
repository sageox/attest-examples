import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, goto, observe, press, read, target, type, until, waitFor } from './home.js';

// The Assist dialog (the speech-bubble button on a dashboard, "A" on the
// keyboard): anyone in the household types to their home here, picks which
// assistant they talk to, and reads the answer. Text only: the session browser
// has no microphone, and HA serves plain HTTP, where browsers refuse one anyway.

const DIALOG = 'ha-voice-command-dialog';
const CHAT = 'ha-assist-chat';

// The toolbar button's accessible name is "Assist (A)" on 2026.11; the "(A)"
// is the keyboard shortcut hint, so match the start only.
const ASSIST_BUTTON = target('button[aria-label^="Assist"]');
// One field and one send button live in the chat. The send button is disabled
// while HA is still answering, which is what "done answering" waits on.
const MESSAGE_FIELD = target('input', { within: CHAT });
const SEND = target('ha-icon-button.listening-icon', { within: CHAT });

// What a German assistant says, as HA 2026.11 words it: the dialog's greeting
// for a German assistant, and the endings of its replies to a command it ran.
// English replies never contain these, so finding one is proof of language.
const GERMAN_GREETING = 'Wie kann ich behilflich sein?';
const GERMAN_MARKERS = [GERMAN_GREETING, 'eingeschaltet', 'ausgeschaltet', 'Entschuldigung'];

export interface ChatMessage extends JsonObject {
  who: 'user' | 'hass';
  error: boolean;
  text: string;
}

interface ChatState extends JsonObject {
  done: boolean;
  open: boolean;
  busy: boolean;
  assistant: string;
  messages: ChatMessage[];
}

/**
 * Page-side: the conversation as drawn. A message's words live in an
 * ha-markdown shadow tree, which innerText never reaches. `done` is true once
 * HA has finished answering the `sent`-th thing the person typed.
 */
function chatProjection(sent: number): string {
  return `(ha) => {
    const chat = ha.deepAll('${CHAT}')[0];
    const dialog = ha.deepAll('${DIALOG}')[0];
    if (!chat || !chat.shadowRoot) return { done: false, open: false, busy: false, assistant: '', messages: [] };
    const messages = [...chat.shadowRoot.querySelectorAll('.message')].map((m) => ({
      who: m.classList.contains('user') ? 'user' : 'hass',
      error: m.classList.contains('error'),
      text: [...m.querySelectorAll('ha-markdown')]
        .map((md) => (md.shadowRoot ? md.shadowRoot.textContent : md.textContent) || '')
        .join(' ').replace(/\\s+/g, ' ').trim(),
    }));
    const send = ha.deepAll('ha-icon-button.listening-icon', chat)[0];
    const busy = !send || ha.disabled(send);
    const trigger = dialog ? ha.deepAll('ha-dropdown ha-button[slot="trigger"]', dialog)[0] : undefined;
    const assistant = trigger ? ha.text(trigger) : '';
    const asked = messages.filter((m) => m.who === 'user').length;
    const last = messages[messages.length - 1];
    const answered = !!last && last.who === 'hass' && last.text !== '' && last.text !== '…';
    return { done: asked >= ${sent} && answered && !busy, open: ha.deepAll('${DIALOG}').length > 0 && messages.length > 0, busy, assistant, messages };
  }`;
}

async function chat(ctx: VerbContext, label: string, sent = 0, timeoutMs = 2_000): Promise<ChatState> {
  const seen = await until<ChatState>(ctx, chatProjection(sent), label, timeoutMs);
  return seen.data ?? { done: false, open: false, busy: false, assistant: '', messages: [] };
}

/**
 * Open the Assist dialog from the Overview's toolbar, the way a person does,
 * unless it is already open. Exported for voice-assistants.ts.
 */
export async function openAssist(ctx: VerbContext): Promise<ChatState> {
  const now = await chat(ctx, 'Is Assist already open?');
  if (now.open) return now;
  await goto(ctx, '/home', 'Open the Overview');
  await waitFor(ctx, ASSIST_BUTTON, 'Wait for the Assist button', 20_000);
  await press(ctx, ASSIST_BUTTON, 'Press Assist');
  await waitFor(ctx, MESSAGE_FIELD, 'Wait for Assist to open');
  // The greeting is HA's first message; it proves the conversation is ready.
  return chat(ctx, 'Wait for the Assist greeting', 0, 10_000);
}

/**
 * Type a sentence into Assist, send it, and wait for HA's answer. Returns that
 * answer and remembers it for the verifications that judge it. Exported for
 * voice-assistants.ts.
 */
export async function askAssist(ctx: VerbContext, sentence: string, timeoutMs = 20_000): Promise<{ reply: string; error: boolean; answered: boolean }> {
  const before = await openAssist(ctx);
  const asked = before.messages.filter((message) => message.who === 'user').length;
  await type(ctx, MESSAGE_FIELD, sentence, `Type "${sentence}"`);
  await press(ctx, SEND, 'Send it to Assist');
  // A local intent answers in well under a second; 20 s covers a host loaded
  // with other scenarios without hiding an answer that never comes. An
  // AI-powered assistant passes its own, longer budget (AI_ANSWER_MS).
  const after = await chat(ctx, 'Wait for Assist to answer', asked + 1, timeoutMs);
  await capture(ctx, `Assist's answer to "${sentence}"`);
  const last = after.messages[after.messages.length - 1];
  const answered = after.done && !!last;
  const reply = answered ? last.text : '';
  const error = answered ? last.error : false;
  ctx.state.set('assistReply', { reply, error, answered });
  return { reply, error, answered };
}

function lastReply(ctx: VerbContext): { reply: string; error: boolean; answered: boolean } {
  const last = ctx.state.get('assistReply') as { reply: string; error: boolean; answered: boolean } | undefined;
  if (!last) throw new Error('Nobody has asked Assist anything yet: an earlier step must ask it');
  return last;
}

/**
 * The exact assistant to switch to. The step that created it appended a
 * per-run tag ("Assistent 3f9a") and exported that name, which reaches this
 * step even from another persona's session; using it means a leftover
 * assistant from an earlier run never answers.
 */
function assistantNamed(base: string | undefined, created: string | undefined): string {
  if (!base) throw new Error('Name the assistant to switch to');
  if (created && created.startsWith(`${base} `)) return created;
  return base;
}

/**
 * Page-side: the entity id behind a friendly name, read from the frontend's
 * own state so a driver can open that device's dialog. Never an assertion.
 */
async function entityIdFor(ctx: VerbContext, name: string): Promise<string> {
  const { ids } = await read<{ ids: string[] }>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant')?.hass;
      const states = hass ? Object.values(hass.states) : [];
      return { ids: states.filter((s) => s.attributes.friendly_name === ${JSON.stringify(name)}).map((s) => s.entity_id) };
    }`,
    `Find the device named ${name}`,
  );
  if (ids.length !== 1) throw new Error(`Expected one device named "${name}", found ${ids.length}`);
  return ids[0];
}

/** REST-side: the state HA reports for the one entity with this friendly name. */
function stateOf(name: string, wanted: string | null): string {
  return `(states) => {
    const found = states.filter((s) => s.attributes && s.attributes.friendly_name === ${JSON.stringify(name)});
    const state = found.length === 1 ? found[0].state : null;
    return { done: ${wanted === null ? 'found.length === 1' : `state === ${JSON.stringify(wanted)}`}, count: found.length, state };
  }`;
}

// An AI-powered assistant answers through a small local model on CPU
// (ha/sidecars/ollama): one tool call and a short answer can take minutes on
// a loaded host. The budget covers that; an answer that
// never comes still fails.
const AI_ANSWER_MS = 8 * 60_000;

/** Page-side: the tool calls the last answer shows under its details, by tool name. */
const LAST_ANSWER_STEPS = `(ha) => {
  const chat = ha.deepAll('${CHAT}')[0];
  const root = chat && chat.shadowRoot;
  const answers = root ? [...root.querySelectorAll('.message.hass')] : [];
  const last = answers[answers.length - 1];
  const wrapper = last ? last.querySelector('.thinking-wrapper') : null;
  const tools = wrapper ? [...wrapper.querySelectorAll('.tool-call .tool-name')].map((t) => t.textContent.trim()) : [];
  return { done: !!wrapper && wrapper.classList.contains('expanded') && tools.length > 0, hasDetails: !!wrapper, expanded: !!wrapper && wrapper.classList.contains('expanded'), tools };
}`;

export const verbs = {
  // Ask an AI-powered assistant: the same typing and sending, with the time a
  // local model needs to call its tools and answer.
  async askAi(ctx: VerbContext, body?: { sentence?: string }): Promise<{ sentence: string; reply: string; error: boolean; answered: boolean }> {
    const sentence = body?.sentence;
    if (!sentence) throw new Error('askAi needs the sentence to type');
    const first = await askAssist(ctx, sentence, AI_ANSWER_MS);
    if (!first.answered || !first.reply.endsWith('…')) return { sentence, ...first };
    // A model's answer streams in: the dialog shows it word by word, ending
    // in "…" until the last word arrives. Wait for the whole answer.
    const whole = await until<ChatState>(
      ctx,
      `(ha) => { const s = (${chatProjection(0)})(ha); const last = s.messages[s.messages.length - 1]; return { ...s, done: !!last && last.who === 'hass' && last.text !== '' && !last.text.endsWith('…') && !s.busy }; }`,
      'Wait for the whole answer',
      AI_ANSWER_MS,
    );
    const last = whole.data?.messages[whole.data.messages.length - 1];
    const reply = whole.satisfied && last ? last.text : first.reply;
    const answered = whole.satisfied;
    ctx.state.set('assistReply', { reply, error: last?.error ?? false, answered });
    await capture(ctx, `The whole answer to "${sentence}"`);
    return { sentence, reply, error: last?.error ?? false, answered };
  },

  // Who answered, and that it answered: the dialog still shows the assistant
  // this scenario set up, and the last message is its reply, not an error.
  async aiAnswered(ctx: VerbContext, body?: { created?: string }) {
    const name = body?.created;
    if (!name) throw new Error('No AI-powered assistant was set up in this scenario');
    const last = lastReply(ctx);
    const now = await chat(ctx, 'Read the conversation');
    await capture(ctx, `${name}'s answer`);
    return { assistant: now.assistant, byThatAssistant: now.assistant === name, answered: last.answered && !last.error && last.reply !== '' };
  },

  // "Show details" under the answer opens what the assistant did: the tools
  // it called. Pressed like a person would, then read.
  async stepsShown(ctx: VerbContext) {
    const before = await until<{ hasDetails: boolean; expanded: boolean; tools: string[] }>(ctx, LAST_ANSWER_STEPS.replace('done: !!wrapper &&', 'done: true ||'), 'Look for details under the answer', 2_000);
    if (before.data?.hasDetails && !before.data.expanded) {
      await press(ctx, target('button.thinking-header', { within: CHAT }), 'Press Show details');
    }
    const seen = await until<{ hasDetails: boolean; expanded: boolean; tools: string[] }>(ctx, LAST_ANSWER_STEPS, 'Read the steps the assistant took', 5_000);
    await capture(ctx, 'The steps the assistant took');
    return { hasDetails: seen.data?.hasDetails === true, tools: seen.data?.tools ?? [], stepsShown: seen.satisfied };
  },

  // Switch a fan off from its own dialog (the speed control's "Off"), so the
  // scenario starts from a known state whatever an earlier run left behind.
  // Fans only: each kind of device draws a different control.
  async switchOffFan(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; off: boolean }> {
    const device = body?.device;
    if (!device) throw new Error('switchOffFan needs the fan name');
    const id = await entityIdFor(ctx, device);
    if (!id.startsWith('fan.')) throw new Error(`"${device}" is ${id}, not a fan; switchOffFan only knows the fan dialog`);
    const off = target('div#option-off', { within: 'ha-state-control-fan-speed' });
    await goto(ctx, `/home?more-info-entity-id=${encodeURIComponent(id)}`, `Open ${device}`);
    await waitFor(ctx, off, `Wait for ${device}'s speed control`);
    const already = await observe<{ state: string | null }>(ctx, '/api/states', stateOf(device, 'off'), `Is ${device} already off?`, 1_000);
    if (!already.satisfied) await press(ctx, off, `Switch ${device} off`);
    const seen = await observe<{ state: string | null }>(ctx, '/api/states', stateOf(device, 'off'), `Wait for ${device} to be off`);
    await capture(ctx, `${device} is off`);
    return { device, off: seen.satisfied };
  },

  // Assist can only act on what Home Assistant has; this proves the named
  // device really does not exist, so a refusal is the right answer.
  async noSuchDevice(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; absent: boolean }> {
    const device = body?.device;
    if (!device) throw new Error('noSuchDevice needs the device name');
    const seen = await observe<{ count: number }>(
      ctx,
      '/api/states',
      `(states) => ({ done: true, count: states.filter((s) => String((s.attributes || {}).friendly_name || '').toLowerCase() === ${JSON.stringify(device.toLowerCase())}).length })`,
      `Look for a device named ${device}`,
    );
    return { device, absent: seen.reachable && seen.data?.count === 0 };
  },

  async ask(ctx: VerbContext, body?: { sentence?: string }): Promise<{ sentence: string; reply: string; error: boolean; answered: boolean }> {
    const sentence = body?.sentence;
    if (!sentence) throw new Error('ask needs the sentence to type');
    return { sentence, ...(await askAssist(ctx, sentence)) };
  },

  // Pick another assistant from the dialog's title menu. The greeting changes
  // to that assistant's language, which is the proof the switch happened.
  async switchAssistant(ctx: VerbContext, body?: { assistant?: string; created?: string }) {
    const name = assistantNamed(body?.assistant, body?.created);
    await openAssist(ctx);
    const menu = target('ha-dropdown ha-button[slot="trigger"]', { within: DIALOG });
    await press(ctx, menu, 'Open the assistant menu');
    const choice = target('ha-dropdown-item', { text: name, within: DIALOG });
    await waitFor(ctx, choice, `Wait for "${name}" in the assistant menu`);
    await press(ctx, choice, `Choose "${name}"`);
    const after = await until<ChatState>(
      ctx,
      `(ha) => { const s = (${chatProjection(0)})(ha); return { ...s, done: s.assistant === ${JSON.stringify(name)} && s.messages.length > 0 }; }`,
      `Wait for Assist to switch to "${name}"`,
      10_000,
    );
    await capture(ctx, `Assist switched to "${name}"`);
    const greeting = after.data?.messages[0]?.text ?? '';
    return { assistant: name, switched: after.satisfied, greeting };
  },

  // --- Verifications over the last answer ----------------------------------

  async confirmed(ctx: VerbContext): Promise<{ reply: string; answered: boolean; refused: boolean; saysTurnedOn: boolean }> {
    const last = lastReply(ctx);
    return { reply: last.reply, answered: last.answered, refused: last.error, saysTurnedOn: /^Turned on\b/.test(last.reply) };
  },

  async refused(ctx: VerbContext): Promise<{ reply: string; answered: boolean; refused: boolean }> {
    const last = lastReply(ctx);
    return { reply: last.reply, answered: last.answered, refused: last.error && last.reply !== '' };
  },

  // HA answers "is the X on?" with "Yes" or "No, off"; the answer must also
  // agree with the state HA itself reports, or Assist told a stale story.
  async toldState(ctx: VerbContext, body?: { device?: string; state?: string }) {
    const device = body?.device;
    const state = body?.state?.trim().toLowerCase();
    if (!device || !state) throw new Error('toldState needs the device and the state');
    const last = lastReply(ctx);
    const positive = ['on', 'open', 'locked', 'home'].includes(state);
    const says = positive ? /^Yes\b/.test(last.reply) : /^No\b/.test(last.reply) && last.reply.toLowerCase().includes(state);
    const seen = await observe<{ state: string | null }>(ctx, '/api/states', stateOf(device, state), `Read ${device} in Home Assistant`, 3_000);
    return { device, expected: state, reply: last.reply, refused: last.error, says, haAgrees: seen.satisfied, haState: seen.data?.state ?? null };
  },

  async inGerman(ctx: VerbContext): Promise<{ reply: string; german: boolean }> {
    const last = lastReply(ctx);
    return { reply: last.reply, german: !last.error && GERMAN_MARKERS.some((marker) => last.reply.includes(marker)) };
  },

  // The dialog greets in the chosen assistant's language before anyone asks.
  async greetedInGerman(ctx: VerbContext): Promise<{ greeting: string; german: boolean }> {
    const now = await chat(ctx, 'Read the Assist greeting');
    const greeting = now.messages[0]?.text ?? '';
    await capture(ctx, 'The Assist greeting');
    return { greeting, german: greeting === GERMAN_GREETING };
  },
};

export const verbsMeta = {
  askAi: { title: 'Ask an AI-powered assistant' },
  aiAnswered: { title: "Read the AI-powered assistant's answer" },
  stepsShown: { title: 'Read the steps the assistant took' },
  switchOffFan: { title: 'Switch a fan off before asking Assist' },
  noSuchDevice: { title: 'Check Home Assistant has no such device' },
  ask: { title: 'Ask Assist' },
  switchAssistant: { title: 'Switch Assist to another assistant' },
  confirmed: { title: "Read Assist's confirmation" },
  refused: { title: "Read Assist's refusal" },
  toldState: { title: "Check Assist's answer against the device" },
  inGerman: { title: "Check Assist's reply is in German" },
  greetedInGerman: { title: 'Check Assist greets in German' },
};
