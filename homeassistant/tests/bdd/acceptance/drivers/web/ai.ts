import type { JsonObject, VerbContext } from '@sageox/attest';

import { randomBytes } from 'node:crypto';

import { startIntegration } from './connectivity.js';
import { capture, goto, observe, press, read, target, type, until, waitFor } from './home.js';
import { need } from './settings-home.js';

// Settings > System > AI: which AI service Home Assistant uses, and the Model
// Context Protocol (MCP) server that lets an outside AI app talk to the home.
// Turning MCP on adds the mcp_server integration; turning it off removes it.
//
// The AI service is local: Ollama, a mock peer beside Home Assistant
// (ha/sidecars/README.md), reached through HA's own Ollama integration. Its
// AI tasks and conversation agents are sub-entries a person adds on the
// integration's page.

const MCP = 'mcp-pref';
const FLOW_DIALOG = 'dialog-data-entry-flow';
const ENABLE = target('ha-button', { text: 'Enable', within: MCP });

interface McpCard extends JsonObject {
  done: boolean;
  enabled: boolean;
  rows: { name: string; url: string; copy: boolean }[];
}

// Page-side: the MCP card. Once on, it lists one row per address an AI app
// can use (the path only, so a screenshot never shows the host), each with a
// "Copy URL" button.
const MCP_CARD = `(ha) => {
  const card = ha.deepAll('${MCP}')[0];
  const root = card && card.shadowRoot;
  const rows = root ? [...root.querySelectorAll('.url-row')].filter(ha.visible).map((row) => ({
    name: ((row.querySelector('.name') || {}).innerText || '').trim(),
    url: ((row.querySelector('.url') || {}).innerText || '').trim(),
    copy: [...row.querySelectorAll('ha-icon-button')].some((b) => b.label === 'Copy URL' && ha.visible(b) && !ha.disabled(b)),
  })) : [];
  const enable = root ? [...root.querySelectorAll('ha-button')].some((b) => ha.visible(b) && ha.text(b) === 'Enable') : false;
  return { done: rows.length > 0 || enable, enabled: rows.length > 0, rows };
}`;

async function mcpCard(ctx: VerbContext, label: string, until_: 'on' | 'off' | 'either' = 'either', timeoutMs = 10_000): Promise<McpCard | null> {
  const project = until_ === 'either' ? MCP_CARD : `(ha) => { const c = (${MCP_CARD})(ha); return { ...c, done: c.done && c.enabled === ${until_ === 'on'} }; }`;
  return (await until<McpCard>(ctx, project, label, timeoutMs)).data;
}

async function turnOff(ctx: VerbContext): Promise<void> {
  await press(ctx, target('ha-icon-button[slot="trigger"]', { within: MCP }), 'Open the Model Context Protocol menu');
  await press(ctx, target('ha-dropdown-item', { text: 'Disable', within: MCP }), 'Choose Disable');
  const confirm = target('ha-button[slot="primaryAction"]', { text: 'Disable', within: 'dialog-box' });
  await waitFor(ctx, confirm, 'Wait for the confirmation');
  await press(ctx, confirm, 'Confirm Disable');
}

// --- Ollama: the household's local AI service --------------------------------

const OLLAMA_URL = 'http://ollama:11434';
// scripts/ha.sh builds this model (ha/sidecars/ollama/Modelfile) and loads it.
const OLLAMA_MODEL = 'home-helper:latest';
const OLLAMA_PAGE = '/config/integrations/integration/ollama';
const FLOW_DIALOG_FORM = 'dialog-data-entry-flow';
const AI_TASKS = 'ai-task-pref';

/** A short random tag: `ready` outlives one scenario, so names are made unique per run. */
function unique(name: string): string {
  return `${name} ${randomBytes(2).toString('hex')}`;
}

/** The exact name this scenario created: the step's name plus its per-run tag. */
export function createdName(base: string, created: string | undefined): string {
  if (created && created.startsWith(`${base} `)) return created;
  throw new Error(`Nothing named "${base}" was created in this scenario`);
}

async function flowShows(ctx: VerbContext, condition: string, label: string, timeoutMs = 20_000): Promise<{ kind: string | null; text: string }> {
  const seen = await until<{ kind: string | null; text: string }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('${FLOW_DIALOG_FORM}')[0];
      const kinds = ['form', 'abort', 'create-entry', 'menu', 'progress', 'loading'];
      const kind = dialog ? kinds.find((k) => ha.deepAll('step-flow-' + k, dialog).some(ha.visible)) || null : null;
      const text = dialog ? ha.deepAll('ha-markdown, p, h2', dialog).filter(ha.visible).map((el) => ha.text(el) || (el.shadowRoot ? el.shadowRoot.textContent : '')).join(' ').replace(/\\s+/g, ' ').trim() : '';
      return { done: (${condition}), kind, text };
    }`,
    label,
    timeoutMs,
  );
  return { kind: seen.data?.kind ?? null, text: seen.data?.text ?? '' };
}

/**
 * Navigate and make sure the page stays: closing a setup dialog makes HA go
 * back in history, and on a loaded host that can land after this navigation
 * started, leaving the browser on the page the dialog was opened from.
 */
async function openSettled(ctx: VerbContext, path: string, label: string): Promise<void> {
  await goto(ctx, path, label);
  const stayed = await until(ctx, `() => ({ done: location.pathname === ${JSON.stringify(path)} })`, `Stay on ${path}`, 3_000);
  if (!stayed.satisfied) await goto(ctx, path, `${label} (again: the page went back)`);
}

/** Wait until the setup dialog has closed, so nothing it does lands on the next page. */
async function flowClosed(ctx: VerbContext): Promise<void> {
  await until(ctx, `(ha) => ({ done: !ha.deepAll('${FLOW_DIALOG_FORM}').some((d) => ha.deepAll('ha-dialog', d).some(ha.visible)) })`, 'Wait for the setup dialog to close', 10_000);
}

async function pressFlowButton(ctx: VerbContext, label: string): Promise<void> {
  const button = target('ha-button[slot="primaryAction"]', { text: label, within: FLOW_DIALOG_FORM });
  await waitFor(ctx, button, `Wait for "${label}"`);
  await press(ctx, button, `Press ${label}`);
}

/** Add Ollama (Settings > Devices & services) unless this instance already has it. */
export async function ensureOllama(ctx: VerbContext): Promise<{ alreadySetUp: boolean; setUp: boolean }> {
  const isLoaded = (timeoutMs: number) =>
    observe<{ loaded: boolean }>(ctx, '/api/config', `(c) => { const loaded = (c.components || []).includes('ollama'); return { done: loaded, loaded }; }`, 'Is Ollama set up?', timeoutMs);
  if ((await isLoaded(1_000)).satisfied) return { alreadySetUp: true, setUp: true };
  await startIntegration(ctx, 'Ollama', 'Ollama');
  const url = target('input[name="url"]', { within: FLOW_DIALOG_FORM });
  await waitFor(ctx, url, 'Wait for the Ollama address');
  await type(ctx, url, OLLAMA_URL, 'Enter the Ollama address');
  await pressFlowButton(ctx, 'Submit');
  await flowShows(ctx, 'kind === "create-entry" || kind === "abort"', 'Wait for Ollama to be added');
  await capture(ctx, 'Ollama added');
  await pressFlowButton(ctx, 'Finish').catch(() => undefined);
  await flowClosed(ctx);
  return { alreadySetUp: false, setUp: (await isLoaded(30_000)).satisfied };
}

/**
 * Add an AI task or a conversation agent on the Ollama page, named and using
 * the suite's model. A conversation agent that controls the home gets the
 * "Device control" API (Assist's tools). Exported for voice-assistants.ts.
 */
export async function addOllamaService(ctx: VerbContext, kind: 'AI task' | 'conversation agent', name: string, controlHome = false): Promise<boolean> {
  await goto(ctx, OLLAMA_PAGE, 'Open the Ollama integration');
  await press(ctx, target('ha-button', { text: `Add ${kind}`, within: 'ha-config-integration-page' }), `Press Add ${kind}`);
  const nameField = target('input#name', { within: FLOW_DIALOG_FORM });
  await waitFor(ctx, nameField, `Wait for the new ${kind} form`);
  await type(ctx, nameField, name, `Name it "${name}"`);
  await press(ctx, target('ha-combo-box-item', { textIncludes: 'Model', within: FLOW_DIALOG_FORM }), 'Open the model list');
  const search = target('input', { within: 'ha-picker-combo-box' });
  await waitFor(ctx, search, 'Wait for the model search');
  await type(ctx, search, OLLAMA_MODEL.split(':')[0], 'Search for the downloaded model');
  await press(ctx, target('ha-list-item-option', { textIncludes: `${OLLAMA_MODEL} (downloaded)` }), `Choose ${OLLAMA_MODEL}`);
  await waitFor(ctx, target('ha-combo-box-item', { textIncludes: OLLAMA_MODEL, within: FLOW_DIALOG_FORM }), 'Wait for the model to be chosen');
  if (controlHome) await press(ctx, target('ha-checkbox', { text: 'Device control', within: FLOW_DIALOG_FORM }), 'Let it control devices');
  await pressFlowButton(ctx, 'Submit');
  const done = await flowShows(ctx, 'kind === "create-entry" || kind === "abort"', `Wait for the ${kind} to be added`, 60_000);
  await capture(ctx, `The ${kind} "${name}"`);
  await pressFlowButton(ctx, 'Finish').catch(() => undefined);
  await flowClosed(ctx);
  return done.kind === 'create-entry';
}

/** Page-side: the entity the "Generate data" picker shows, by its name. */
const CHOSEN_SERVICE = `(ha) => {
  const card = ha.deepAll('${AI_TASKS}')[0];
  const picker = card ? ha.deepAll('ha-entity-picker', card).find((p) => p.dataset.name === 'gen_data_entity_id') : undefined;
  const hass = document.querySelector('home-assistant')?.hass;
  const value = picker ? picker.value : undefined;
  const state = value && hass ? hass.states[value] : undefined;
  const shown = picker ? ha.deepAll('ha-combo-box-item', picker).filter(ha.visible).map(ha.text).join(' ') : '';
  return { done: !!picker && card.hasUpdated !== false, value: value || null, name: state ? state.attributes.friendly_name : null, shown };
}`;

export const verbs = {
  // An AI task on the household's Ollama, named per run so an earlier run's
  // leftover is never the one picked.
  async setUpAiService(ctx: VerbContext, body?: { name?: string }) {
    const { name } = need('setUpAiService', body, 'name');
    const named = unique(name);
    const ollama = await ensureOllama(ctx);
    const added = await addOllamaService(ctx, 'AI task', named);
    const entity = await observe<{ id: string | null }>(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((x) => x.entity_id.startsWith('ai_task.') && x.attributes.friendly_name === ${JSON.stringify(named)}); return { done: !!s, id: s ? s.entity_id : null }; }`,
      `Wait for the AI task "${named}"`,
      20_000,
    );
    return { name: named, ollama: ollama.setUp, added: added && entity.satisfied };
  },

  // AI tasks card > "Generate data": the service HA uses for AI tasks and
  // suggestions (names, descriptions). Saved with the card's Save button.
  async pickAiService(ctx: VerbContext, body?: { name?: string; created?: string }) {
    const { name } = need('pickAiService', body, 'name');
    const named = createdName(name, body?.created);
    await openSettled(ctx, '/config/ai', 'Open Settings > System > AI');
    const picker = target('ha-entity-picker[data-name="gen_data_entity_id"]', { within: AI_TASKS });
    await waitFor(ctx, picker, 'Wait for the AI tasks card');
    await press(ctx, target('ha-combo-box-item', { within: 'ha-entity-picker[data-name="gen_data_entity_id"]' }), 'Open the Generate data picker');
    const search = target('input', { within: 'ha-picker-combo-box' });
    await waitFor(ctx, search, 'Wait for the picker search');
    await type(ctx, search, named, `Search for "${named}"`);
    await press(ctx, target('ha-list-item-option', { textIncludes: named }), `Choose "${named}"`);
    await press(ctx, target('ha-progress-button', { text: 'Save', within: AI_TASKS }), 'Press Save');
    const saved = await until<{ name: string | null }>(ctx, `(ha) => { const c = (${CHOSEN_SERVICE})(ha); return { ...c, done: c.name === ${JSON.stringify(named)} }; }`, 'Wait for the choice to show', 10_000);
    await capture(ctx, `"${named}" chosen for AI tasks`);
    return { name: named, chosen: saved.satisfied };
  },

  // What the AI tasks card shows as chosen, read in place (after a reload, too).
  async chosenAiService(ctx: VerbContext, body?: { name?: string; created?: string }) {
    const { name } = need('chosenAiService', body, 'name');
    const named = createdName(name, body?.created);
    const here = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Note the page');
    if (here.path !== '/config/ai') await openSettled(ctx, '/config/ai', 'Open Settings > System > AI');
    const seen = await until<{ name: string | null; shown: string }>(ctx, `(ha) => { const c = (${CHOSEN_SERVICE})(ha); return { ...c, done: c.name === ${JSON.stringify(named)} && c.shown.includes(${JSON.stringify(named)}) }; }`, 'Read the chosen AI service', 15_000);
    await capture(ctx, 'The chosen AI service');
    return { name: named, chosen: seen.satisfied, showing: seen.data?.shown ?? '' };
  },

  async open(ctx: VerbContext) {
    await goto(ctx, '/config/ai', 'Open Settings > System > AI');
    await waitFor(ctx, target('h1', { textIncludes: 'Model Context Protocol', within: MCP }), 'Wait for the Model Context Protocol card');
    const card = await mcpCard(ctx, 'Read the Model Context Protocol card');
    return { opened: card !== null };
  },

  // The card's Enable button. A server an earlier run left on is turned off
  // first, through the same menu a person would use, so this always proves
  // the turning on.
  async turnOnMcp(ctx: VerbContext) {
    const before = await mcpCard(ctx, 'Read the Model Context Protocol card');
    const leftOn = before?.enabled === true;
    if (leftOn) {
      await turnOff(ctx);
      await mcpCard(ctx, 'Wait for the server to be off', 'off');
    }
    await press(ctx, ENABLE, 'Press Enable');
    const after = await mcpCard(ctx, 'Wait for the server to be on', 'on', 20_000);
    await capture(ctx, 'The Model Context Protocol server is on');
    return { leftOnByEarlierRun: leftOn, enabled: after?.enabled === true };
  },

  async addresses(ctx: VerbContext) {
    const card = await mcpCard(ctx, 'Read the addresses', 'on');
    await capture(ctx, 'The addresses for an AI app');
    const rows = card?.rows ?? [];
    return {
      count: rows.length,
      names: rows.map((row) => row.name),
      mainAddress: rows.some((row) => row.url.endsWith('/api/mcp')),
      allCopyable: rows.length > 0 && rows.every((row) => row.copy),
    };
  },

  // Configure (the cog on the main address) opens HA's options for the
  // server; "Require an administrator account" is on unless an owner turned
  // it off. Read it, then close without changing anything.
  async adminOnly(ctx: VerbContext) {
    await press(ctx, target('button[aria-label="Configure"]', { within: MCP }), 'Press Configure');
    await waitFor(ctx, target('ha-selector-boolean', { within: FLOW_DIALOG }), 'Wait for the server options');
    const { found, on } = await read<{ found: boolean; on: boolean }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${FLOW_DIALOG}')[0];
        const option = dialog ? ha.deepAll('ha-selector-boolean', dialog).find((s) => s.label === 'Require an administrator account') : undefined;
        const sw = option ? ha.deepAll('ha-switch', option)[0] : undefined;
        return { found: !!option, on: !!sw && sw.checked === true };
      }`,
      'Read "Require an administrator account"',
    );
    await capture(ctx, 'The server options');
    await press(ctx, target('button[aria-label="Close"]', { within: FLOW_DIALOG }), 'Close the options without saving');
    return { optionShown: found, adminRequired: on };
  },

  // Put Home Assistant back the way it was: the server off, its integration
  // removed (HA's own Disable does both).
  async turnOffMcp(ctx: VerbContext) {
    const before = await mcpCard(ctx, 'Read the Model Context Protocol card');
    if (before?.enabled) await turnOff(ctx);
    const after = await mcpCard(ctx, 'Wait for the server to be off', 'off');
    await capture(ctx, 'The Model Context Protocol server is off');
    return { off: after !== null && after.enabled === false };
  },
};

export const verbsMeta = {
  setUpAiService: { title: 'Set up an AI service' },
  pickAiService: { title: 'Choose the AI service for AI tasks' },
  chosenAiService: { title: 'Read the chosen AI service' },
  open: { title: 'Open AI settings' },
  turnOnMcp: { title: 'Turn on the Model Context Protocol server' },
  addresses: { title: 'Read the addresses for an AI app' },
  adminOnly: { title: 'Read who may connect' },
  turnOffMcp: { title: 'Turn off the Model Context Protocol server' },
};
