import type { VerbContext } from '@sageox/attest';

import { attemptToOpen, goto, press, target, type, until, waitFor, waitForPath } from './home.js';
import {
  ABSENT_AFTER_MS,
  currentPath,
  editorMenu,
  entityIdFor,
  listed,
  type ListPage,
  type Made,
  made,
  MORE_INFO,
  need,
  offeredInAutomation,
  openEntity,
  PROMPT,
  pasteYaml,
  remember,
  sameTag,
  SAVE_BUTTON,
  saveChanges,
  setLightExactly,
  unique,
  yamlShown,
} from './scripts.js';

// Settings > Automations & scenes > Scenes: the scene list, the scene editor
// (live edit, review mode and YAML) and a scene's own dialog for activating
// it. Plus putting a light at an exact brightness first, which the scenes
// here are about.

const SCENE_EDITOR = 'ha-scene-editor';
const SCENE_LIST: ListPage = { path: '/config/scene/dashboard', picker: 'ha-scene-dashboard', noun: 'scene' };
// A new scene's Save asks for its name in this dialog; Rename uses it too.
const SAVE_DIALOG = 'ha-dialog-scene-save';
const SAVED_SCENE = '/config/scene/edit/\\d+$';
// The editor's menu button; present in every mode, so it marks the editor drawn.
const EDITOR_MENU_HOST = 'ha-dropdown[slot="toolbar-icon"] > ha-icon-button[aria-haspopup="menu"]';

// HA brightness is 0-255; "20%" is round(b / 2.55), which a slider or a
// stored scene may land one point either side of.
const toBrightness = (percent: number) => Math.round(percent * 2.55);
const toPercent = (brightness: number) => Math.round(brightness / 2.55);

/** One light in a scene: on at a brightness, or off. */
interface Held {
  light: string;
  percent: number | null;
}

function scene(ctx: VerbContext, base: string): Made & { id: string } {
  const found = made(ctx, 'scene', base);
  if (!found.id) throw new Error(`The scene "${base}" was never saved`);
  return found as Made & { id: string };
}

async function sceneId(ctx: VerbContext): Promise<string | null> {
  const match = /\/config\/scene\/edit\/(\d+)$/.exec(await currentPath(ctx));
  return match ? match[1] : null;
}

async function openEditor(ctx: VerbContext, id: string, label: string) {
  await goto(ctx, `/config/scene/edit/${id}`, label);
  await waitFor(ctx, target(EDITOR_MENU_HOST, { within: SCENE_EDITOR }), 'Wait for the scene editor');
}

async function toYaml(ctx: VerbContext) {
  await editorMenu(ctx, SCENE_EDITOR, 'toggle-yaml', 'Choose Edit in YAML');
  await waitFor(ctx, target('.cm-content', { within: 'ha-code-editor' }), 'Wait for the YAML editor');
}

async function sceneYaml(ctx: VerbContext, name: string, held: Held[]): Promise<string[]> {
  const lines = [`name: "${name}"`, 'entities:'];
  for (const { light, percent } of held) {
    lines.push(`  ${await entityIdFor(ctx, light, 'light')}:`);
    if (percent === null) lines.push('    state: "off"');
    else lines.push('    state: "on"', `    brightness: ${toBrightness(percent)}`);
  }
  return lines;
}

/**
 * Save a new scene: HA asks for its name, then moves to the scene's address.
 * Records it under the name the feature uses.
 */
async function saveNew(ctx: VerbContext, base: string): Promise<boolean> {
  const named = unique(base);
  await press(ctx, target(SAVE_BUTTON, { within: SCENE_EDITOR }), 'Press Save');
  const field = target('input', { within: SAVE_DIALOG });
  await waitFor(ctx, field, 'Wait for HA to ask for a name');
  await type(ctx, field, named, 'Name the scene');
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: SAVE_DIALOG }), 'Save with that name');
  const saved = await waitForPath(ctx, SAVED_SCENE, 'Wait for the save', 10_000);
  remember(ctx, 'scene', base, { name: named, id: saved ? await sceneId(ctx) : null, previous: null });
  return saved;
}

/** A new scene written in the YAML editor and saved. */
async function writeScene(ctx: VerbContext, base: string, held: Held[]): Promise<boolean> {
  await goto(ctx, '/config/scene/edit/new', 'Open a new scene');
  await waitFor(ctx, target(EDITOR_MENU_HOST, { within: SCENE_EDITOR }), 'Wait for the new scene editor');
  await toYaml(ctx);
  // The name the dialog is given on save wins; the YAML's is a placeholder.
  await pasteYaml(ctx, await sceneYaml(ctx, base, held), 'Paste the scene YAML');
  return saveNew(ctx, base);
}

/**
 * What the scene holds, read from its YAML: for each light, its state and
 * brightness in percent. YAML is the one place the editor shows brightness as
 * a number.
 */
function heldIn(lines: string[], entity: string): { state: string | null; percent: number | null } {
  const start = lines.findIndex((line) => line.trim() === `${entity}:`);
  if (start < 0) return { state: null, percent: null };
  const indent = lines[start].length - lines[start].trimStart().length;
  let state: string | null = null;
  let percent: number | null = null;
  for (const line of lines.slice(start + 1)) {
    if (line.trim() && line.length - line.trimStart().length <= indent) break;
    const pair = /^\s*([a-z_]+):\s*["']?([^"']*)["']?\s*$/.exec(line);
    if (pair?.[1] === 'state') state = pair[2];
    if (pair?.[1] === 'brightness') percent = toPercent(Number(pair[2]));
  }
  return { state, percent };
}

/**
 * The rows the visual editor shows, one per entity in the scene, each with the
 * state its badge draws. A light that belongs to a device is listed under its
 * device, any other entity on its own; both rows carry the entity.
 */
async function rowsShown(ctx: VerbContext): Promise<string[]> {
  const shown = await until<{ rows: string[] }>(
    ctx,
    `(ha) => {
      const editor = ha.deepAll(${JSON.stringify(SCENE_EDITOR)})[0] ?? document;
      const rows = ha.deepAll('ha-list-item', editor).filter((row) => row.entityId && ha.visible(row)).map((row) => {
        // The badge draws the scene's stored target in review mode: on/off and,
        // for a light, how bright its icon is.
        const badge = ha.deepAll('state-badge', row)[0];
        const held = badge && badge.stateObj ? badge.stateObj : null;
        const bright = held && typeof held.attributes.brightness === 'number' ? ' ' + Math.round(held.attributes.brightness / 2.55) + '%' : '';
        return ha.text(row).split('\\n')[0].trim() + ': ' + (held ? held.state + bright : 'no badge');
      });
      return { done: rows.length > 0, rows };
    }`,
    'Read the scene in the visual editor',
    10_000,
  );
  return shown.data?.rows ?? [];
}

const lightsOf = (body: { light?: string; other?: string; percent?: string }): Held[] => [
  { light: body.light as string, percent: Number(body.percent) },
  ...(body.other ? [{ light: body.other, percent: null }] : []),
];

export const verbs = {
  // --- Lights the scenes are about. ---

  async setLight(ctx: VerbContext, body?: { light?: string; percent?: string }) {
    const { light, percent } = need('setLight', body, 'light', 'percent');
    const seen = await setLightExactly(ctx, light as string, Number(percent));
    return { set: seen.matches, state: seen.state, percent: seen.percent };
  },

  // --- Setting up a scene a scenario needs. ---

  async haveScene(ctx: VerbContext, body?: { scene?: string; light?: string; percent?: string; other?: string }) {
    const { scene: base } = need('haveScene', body, 'scene', 'light', 'percent');
    const saved = await writeScene(ctx, base as string, lightsOf(body ?? {}));
    // The editor reopens the saved scene in review mode; note what it shows
    // for a later before-and-after comparison.
    if (saved) ctx.state.set('sceneRowsBefore', await rowsShown(ctx));
    const id = made(ctx, 'scene', base as string).id;
    return { saved, path: `/config/scene/edit/${id}` };
  },

  // --- Making scenes. ---

  // Scenes > Create scene opens Live Edit: each entity added is captured as it
  // is right now. Saving (and naming) is the next step.
  async capture(ctx: VerbContext, body?: { scene?: string; light?: string; other?: string }) {
    const { scene: base, light, other } = need('capture', body, 'scene', 'light', 'other');
    await goto(ctx, SCENE_LIST.path, 'Open Scenes');
    await press(ctx, target(SAVE_BUTTON, { text: 'Create scene', within: SCENE_LIST.picker }), 'Press Create scene');
    for (const name of [light, other] as string[]) {
      const picker = target('ha-combo-box-item', { textIncludes: 'Select an entity', within: SCENE_EDITOR });
      await waitFor(ctx, picker, 'Wait for the entity picker');
      await press(ctx, picker, 'Add an entity');
      const searchBox = target('input', { within: 'ha-picker-combo-box' });
      await waitFor(ctx, searchBox, 'Wait for the picker search');
        await type(ctx, searchBox, name, `Search for "${name}"`);
      await press(ctx, target('ha-list-item-option', { text: name, textIncludes: `${name} Light` }), `Pick the ${name} light`);
      await waitFor(ctx, target('ha-list-item.entity', { textIncludes: name, within: SCENE_EDITOR }), `Wait for ${name} in the scene`);
    }
    ctx.state.set('sceneDraft', base as string);
    return { captured: true };
  },

  // A new scene written in YAML: name it on save.
  async createHolding(ctx: VerbContext, body?: { scene?: string; light?: string; state?: string }) {
    const { scene: base, light, state } = need('createHolding', body, 'scene', 'light', 'state');
    await goto(ctx, SCENE_LIST.path, 'Open Scenes');
    await press(ctx, target(SAVE_BUTTON, { text: 'Create scene', within: SCENE_LIST.picker }), 'Press Create scene');
    await waitFor(ctx, target(EDITOR_MENU_HOST, { within: SCENE_EDITOR }), 'Wait for the new scene editor');
    await toYaml(ctx);
    const entity = await entityIdFor(ctx, light as string, 'light');
    await pasteYaml(ctx, [`name: "${base}"`, 'entities:', `  ${entity}:`, `    state: "${state === 'on' ? 'on' : 'off'}"`], 'Write the scene in YAML');
    ctx.state.set('sceneDraft', base as string);
    return { written: true };
  },

  // A new scene asks for its name on Save; a saved one just saves.
  async save(ctx: VerbContext) {
    const draft = ctx.state.get('sceneDraft');
    if ((await currentPath(ctx)).endsWith('/new')) {
      if (typeof draft !== 'string') throw new Error('No new scene being made: an earlier step must start one');
      ctx.state.set('sceneDraft', null);
      return { hadChanges: true, saved: await saveNew(ctx, draft) };
    }
    return saveChanges(ctx, SCENE_EDITOR);
  },

  // Opens the saved scene, switches it to YAML and changes the light's
  // brightness there. Saving is the next step.
  async changeBrightness(ctx: VerbContext, body?: { scene?: string; light?: string; percent?: string }) {
    const { scene: base, light, percent } = need('changeBrightness', body, 'scene', 'light', 'percent');
    const found = await scene(ctx, base as string);
    await openEditor(ctx, found.id, `Open ${found.name}`);
    await toYaml(ctx);
    const entity = await entityIdFor(ctx, light as string, 'light');
    const lines = await yamlShown(ctx);
    const start = lines.findIndex((line) => line.trim() === `${entity}:`);
    if (start < 0) throw new Error(`The scene's YAML holds no ${entity}: ${lines.join(' / ')}`);
    const indent = lines[start].length - lines[start].trimStart().length;
    let end = lines.findIndex((line, index) => index > start && line.trim() !== '' && line.length - line.trimStart().length <= indent);
    if (end < 0) end = lines.length;
    // The light's block, with its brightness replaced and any color or
    // brightness detail a live capture stored left as is.
    const block = lines.slice(start + 1, end).filter((line) => !/^\s*brightness:/.test(line) && !/^\s*state:/.test(line));
    const pad = ' '.repeat(indent + 2);
    const edited = [...lines.slice(0, start + 1), `${pad}state: "on"`, `${pad}brightness: ${toBrightness(Number(percent))}`, ...block, ...lines.slice(end)];
    await pasteYaml(ctx, edited.filter((line, index) => index < edited.length - 1 || line !== ''), `Hold ${light} at ${percent}%`);
    return { changed: true };
  },

  async rename(ctx: VerbContext, body?: { scene?: string; name?: string }) {
    const { scene: base, name } = need('rename', body, 'scene', 'name');
    const found = await scene(ctx, base as string);
    const named = sameTag(found.name, name as string);
    await openEditor(ctx, found.id, `Open ${found.name}`);
    await editorMenu(ctx, SCENE_EDITOR, 'rename', 'Choose Rename');
    const field = target('input', { within: SAVE_DIALOG });
    await waitFor(ctx, field, 'Wait for the rename dialog');
    await type(ctx, field, named, 'Type the new name');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: SAVE_DIALOG }), 'Confirm the name');
    const { hadChanges, saved } = await saveChanges(ctx, SCENE_EDITOR);
    remember(ctx, 'scene', name as string, { name: named, id: found.id, previous: found.name });
    return { hadChanges, saved };
  },

  // Editor menu > Duplicate opens the copy as a new scene; Save asks for its name.
  async duplicate(ctx: VerbContext, body?: { scene?: string; copy?: string }) {
    const { scene: base, copy } = need('duplicate', body, 'scene', 'copy');
    const found = await scene(ctx, base as string);
    await openEditor(ctx, found.id, `Open ${found.name}`);
    await editorMenu(ctx, SCENE_EDITOR, 'duplicate', 'Choose Duplicate');
    const copying = await waitForPath(ctx, '/config/scene/edit/new$', 'Wait for the copy to open', 10_000);
    return { copying, saved: await saveNew(ctx, copy as string) };
  },

  async remove(ctx: VerbContext, body?: { scene?: string }) {
    const { scene: base } = need('remove', body, 'scene');
    const found = await scene(ctx, base as string);
    await openEditor(ctx, found.id, `Open ${found.name}`);
    await editorMenu(ctx, SCENE_EDITOR, 'delete', 'Choose Delete');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: PROMPT }), 'Confirm the delete');
    return { removed: await waitForPath(ctx, '/config/scene/dashboard', 'Wait to land back on the list', 10_000) };
  },

  async switchToYaml(ctx: VerbContext) {
    await toYaml(ctx);
    return { yaml: true };
  },

  async switchToVisual(ctx: VerbContext) {
    await editorMenu(ctx, SCENE_EDITOR, 'toggle-yaml', 'Choose Edit in visual editor');
    return { visual: (await rowsShown(ctx)).length > 0 };
  },

  // --- Using it. ---

  async activate(ctx: VerbContext, body?: { scene?: string }) {
    const { scene: base } = need('activate', body, 'scene');
    const found = made(ctx, 'scene', base as string);
    await goto(ctx, '/home', 'Open the Overview');
    const entity = await entityIdFor(ctx, found.name, 'scene');
    const activate = target('ha-button', { text: 'Activate', within: MORE_INFO });
    await openEntity(ctx, entity, activate, `Open the ${found.name} scene`);
    await press(ctx, activate, `Activate ${found.name}`);
    return { activated: true };
  },

  async tryToOpen(ctx: VerbContext, body?: { scene?: string; path?: string }) {
    const { scene: base, path } = need('tryToOpen', body, 'scene', 'path');
    return attemptToOpen(ctx, 'Scenes', { path: path as string, landmark: SCENE_EDITOR, label: `the scene "${base}"` });
  },

  // --- What it shows. ---

  // Opens the saved scene and reads what it holds from its YAML.
  async holds(ctx: VerbContext, body?: { scene?: string; light?: string; percent?: string; other?: string }) {
    const { scene: base, light, percent, other } = need('holds', body, 'scene', 'light', 'percent', 'other');
    const found = await scene(ctx, base as string);
    await openEditor(ctx, found.id, `Open ${found.name}`);
    await toYaml(ctx);
    const lines = await yamlShown(ctx);
    const first = heldIn(lines, await entityIdFor(ctx, light as string, 'light'));
    const second = heldIn(lines, await entityIdFor(ctx, other as string, 'light'));
    return {
      first: `${first.state} ${first.percent ?? ''}`,
      second: `${second.state}`,
      firstHeld: first.state === 'on' && first.percent !== null && Math.abs(first.percent - Number(percent)) <= 1,
      secondOff: second.state === 'off',
    };
  },

  async sameAsBefore(ctx: VerbContext, body?: { light?: string; percent?: string; other?: string }) {
    const { light, percent, other } = need('sameAsBefore', body, 'light', 'percent', 'other');
    const before = (ctx.state.get('sceneRowsBefore') ?? []) as string[];
    const after = await rowsShown(ctx);
    return {
      before: before.join(' | '),
      after: after.join(' | '),
      same: JSON.stringify(before) === JSON.stringify(after),
      // A row reads "<name><integration>: <state>": the name leads, the held
      // state ends it.
      firstHeld: after.some((row) => row.startsWith(light as string) && row.endsWith(`: on ${percent}%`)),
      secondOff: after.some((row) => row.startsWith(other as string) && row.endsWith(': off')),
    };
  },

  async isListed(ctx: VerbContext, body?: { scene?: string }) {
    const { scene: base } = need('isListed', body, 'scene');
    const found = made(ctx, 'scene', base as string);
    return { name: found.name, listed: await listed(ctx, SCENE_LIST, found.name, 10_000) };
  },

  async stillListed(ctx: VerbContext, body?: { scene?: string }) {
    const { scene: base } = need('stillListed', body, 'scene');
    const found = made(ctx, 'scene', base as string);
    const onList = (await currentPath(ctx)).startsWith(SCENE_LIST.path);
    return { name: found.name, listed: await listed(ctx, SCENE_LIST, found.name, 10_000, !onList) };
  },

  async isNotListed(ctx: VerbContext, body?: { scene?: string }) {
    const { scene: base } = need('isNotListed', body, 'scene');
    const all = (ctx.state.get('made:scene') ?? {}) as Record<string, Made>;
    const renamed = Object.values(all).find((entry) => entry.previous && entry.previous.split(' ').slice(0, -1).join(' ') === base);
    const name = renamed?.previous ?? made(ctx, 'scene', base as string).name;
    // Deleting lands on the list already; read it there rather than reload it
    // while Home Assistant is still navigating back to it.
    const onList = (await currentPath(ctx)).startsWith(SCENE_LIST.path);
    return { name, listed: await listed(ctx, SCENE_LIST, name, ABSENT_AFTER_MS, !onList) };
  },

  async offered(ctx: VerbContext, body?: { scene?: string }) {
    const { scene: base } = need('offered', body, 'scene');
    return offeredInAutomation(ctx, made(ctx, 'scene', base as string).name);
  },
};

export const verbsMeta = {
  setLight: { title: 'Put a light at an exact brightness' },
  haveScene: { title: 'Have a saved scene' },
  capture: { title: 'Capture lights in a new scene' },
  createHolding: { title: 'Write a new scene' },
  save: { title: 'Save the scene' },
  changeBrightness: { title: "Change a light's brightness in the scene" },
  rename: { title: 'Rename the scene' },
  duplicate: { title: 'Duplicate the scene' },
  remove: { title: 'Delete the scene' },
  switchToYaml: { title: 'Switch the scene editor to YAML' },
  switchToVisual: { title: 'Switch the scene editor back to visual' },
  activate: { title: 'Activate the scene' },
  tryToOpen: { title: 'Try to open the scene' },
  holds: { title: 'Read what the scene holds' },
  sameAsBefore: { title: 'Compare the scene with how it was' },
  isListed: { title: 'Find the scene in the list' },
  stillListed: { title: 'Check the scene is still listed' },
  isNotListed: { title: 'Check the scene is not in the list' },
  offered: { title: 'See whether an automation can pick the scene' },
};
