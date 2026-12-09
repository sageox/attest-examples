import type { VerbContext } from '@sageox/attest';

import { addDashboard, dashboardNamed, lastDashboard, openDashboard, setDashboardYaml, startEditing, stopEditing } from './dashboards.js';
import { drag, key, observe, press, read, reloadPage, target, until, waitFor } from './home.js';
import { markOne } from './more-info.js';

// Dashboard cards the Home Assistant docs describe: the entity filter card,
// the Markdown card, the tile card's three actions, and automatic sections.
// Dashboards are made per run (dashboards.ts) from the YAML below; the demo
// lights are driven through their own tiles, as a person would.

const LIGHTS: Readonly<Record<string, string>> = {
  'Kitchen Lights': 'light.kitchen_lights',
  'Bed Light': 'light.bed_light',
  'Ceiling Lights': 'light.ceiling_lights',
};

function lightId(name: string): string {
  const id = LIGHTS[name];
  if (!id) throw new Error(`No light "${name}" is known; known: ${Object.keys(LIGHTS).join(', ')}`);
  return id;
}

// show_empty defaults to true: the first filter keeps its (empty) card, the
// second hides it. The plain tiles are the controls a person would use.
const LIGHT_TILES = Object.values(LIGHTS).flatMap((id) => ['      - type: tile', `        entity: ${id}`]);

const DASHBOARDS: Readonly<Record<string, string[]>> = {
  'lights-on-lists': [
    ...LIGHT_TILES,
    '      - type: entity-filter',
    '        card:',
    '          title: Left on',
    '        entities: [light.kitchen_lights, light.bed_light, light.ceiling_lights]',
    '        state_filter: ["on"]',
    '      - type: entity-filter',
    '        show_empty: false',
    '        card:',
    '          title: Left on (hides)',
    '        entities: [light.kitchen_lights, light.bed_light, light.ceiling_lights]',
    '        state_filter: ["on"]',
  ],
  'status-sentence': [
    ...LIGHT_TILES,
    '      - type: markdown',
    '        content: |',
    "          The kitchen light is {{ states('light.kitchen_lights') }}.",
    '',
    '          <script>window.attestMarkdownScript = "ran";</script>',
    '          <p>Notes below the script.</p>',
  ],
  'tile-actions': [
    '      - type: tile',
    '        entity: light.kitchen_lights',
    '        tap_action:',
    '          action: more-info',
    '        icon_tap_action:',
    '          action: toggle',
    '        hold_action:',
    '          action: perform-action',
    '          perform_action: light.turn_on',
    '          target:',
    '            entity_id: light.bed_light',
    '      - type: tile',
    '        entity: light.bed_light',
    '      - type: tile',
    '        entity: light.ceiling_lights',
  ],
};

function dashboardYaml(kind: string): string {
  const cards = DASHBOARDS[kind];
  if (!cards) throw new Error(`No dashboard "${kind}" is known; known: ${Object.keys(DASHBOARDS).join(', ')}`);
  return ['views:', '  - title: Home', '    path: home', '    type: sections', '    sections:', '      - type: grid', '        cards:', ...cards.map((line) => (line === '' ? line : `    ${line}`)), ''].join('\n');
}

/** Home Assistant's own state of a light, read from its API. */
async function stateOf(ctx: VerbContext, name: string): Promise<string | null> {
  const id = lightId(name);
  const seen = await observe<{ state: string | null }>(
    ctx,
    '/api/states',
    `(states) => { const s = states.find((x) => x.entity_id === ${JSON.stringify(id)}); return { done: true, state: s ? s.state : null }; }`,
    `Read ${name} in Home Assistant`,
  );
  return seen.data?.state ?? null;
}

/** Wait for Home Assistant to report the light in `wanted`; returns what it ended on. */
async function lightBecomes(ctx: VerbContext, name: string, wanted: string): Promise<string | null> {
  const id = lightId(name);
  const seen = await until<{ state: string | null }>(
    ctx,
    `() => { const s = document.querySelector('home-assistant').hass.states[${JSON.stringify(id)}]; return { done: !!s && s.state === ${JSON.stringify(wanted)}, state: s ? s.state : null }; }`,
    `Wait for ${name} to be ${wanted}`,
    10_000,
  );
  return seen.data?.state ?? null;
}

/** The dashboard's tile for the light, as page-side source: the card, its icon, its text area. */
function tilePart(name: string, part: string): string {
  return `(ha) => ha.deepAll('hui-tile-card').filter(ha.visible).filter((t) => { const i = ha.deepAll('ha-tile-info', t)[0]; const s = i && i.querySelector('[slot="primary"]'); return String((i && i.primary) || (s && s.innerText) || '').trim() === ${JSON.stringify(name)}; }).flatMap((t) => ha.deepAll(${JSON.stringify(part)}, t).filter(ha.visible).slice(0, 1))`;
}

async function pressTilePart(ctx: VerbContext, name: string, part: string, what: string): Promise<void> {
  // The tiles draw a moment after the dashboard does.
  await until(ctx, `(ha) => ({ done: (${tilePart(name, part)})(ha).length === 1 })`, `Wait for the tile for ${name}`, 15_000);
  const mark = await markOne(ctx, tilePart(name, part), `Find the ${what} of the tile for ${name}`);
  await press(ctx, target(mark), `Press the ${what} of ${name}`);
}

async function ensureLight(ctx: VerbContext, name: string, wanted: string): Promise<string | null> {
  if ((await stateOf(ctx, name)) !== wanted) await pressTilePart(ctx, name, 'ha-tile-icon', 'icon');
  return lightBecomes(ctx, name, wanted);
}

/** Page-side: all the text under a node, through shadow roots. */
const DEEP_TEXT = `const deepText = (node) => [...(node.shadowRoot ? node.shadowRoot.childNodes : []), ...node.childNodes].map((c) => (c.nodeType === 3 ? c.textContent : c.nodeType === 1 && c.tagName !== 'STYLE' ? deepText(c) : '')).join(' ');`;

/** Any "more info" dialog open right now. */
const MORE_INFO_OPEN = `(ha) => ha.deepAll('ha-more-info-dialog, more-info-content').some(ha.visible)`;

/** What an entity-filter card shows: is it drawn, and the names of its rows. */
async function filterCard(ctx: VerbContext, title: string, ready: string): Promise<{ drawn: boolean; rows: string[] }> {
  const seen = await until<{ drawn: boolean; rows: string[] }>(
    ctx,
    `(ha) => {
      ${DEEP_TEXT}
      const cards = ha.deepAll('hui-entity-filter-card');
      const mine = cards.find((c) => deepText(c).includes(${JSON.stringify(title)}) && (${JSON.stringify(title)} !== 'Left on' || !deepText(c).includes('(hides)')));
      const drawn = !!mine && ha.visible(mine) && ha.deepAll('ha-card', mine).some(ha.visible);
      const rows = drawn ? [...new Set(ha.deepAll('hui-toggle-entity-row, hui-sensor-entity-row, hui-simple-entity-row, hui-generic-entity-row', mine).filter(ha.visible).map((r) => deepText(r).replace(/\\s+/g, ' ').trim()))] : [];
      const state = { drawn, rows };
      return { ...state, done: (${ready})(state) };
    }`,
    `Read the list "${title}"`,
    10_000,
  );
  return seen.data ?? { drawn: false, rows: [] };
}

export const verbs = {
  // A dashboard of this run, holding the cards of the named kind.
  async dashboardFor(ctx: VerbContext, body?: { title?: string; kind?: string }): Promise<{ title: string; ready: boolean }> {
    if (!body?.title || !body.kind) throw new Error('dashboardFor needs the title and the kind');
    const yaml = dashboardYaml(body.kind);
    const { title } = await addDashboard(ctx, body.title, 'New dashboard from scratch');
    await setDashboardYaml(ctx, body.title, yaml);
    await openDashboard(ctx, body.title);
    return { title, ready: true };
  },

  // Press each light's own icon until Home Assistant says it is in `state`.
  async lightsTo(ctx: VerbContext, body?: { title?: string; lights?: string; first?: string; second?: string; third?: string; state?: string }): Promise<{ states: Record<string, string | null>; done: boolean }> {
    const lights = [body?.lights, body?.first, body?.second, body?.third].filter((l): l is string => !!l);
    if (!body?.title || lights.length === 0 || !body.state) throw new Error('lightsTo needs the dashboard, the lights and the state');
    const here = await read<{ onIt: boolean }>(ctx, `() => ({ onIt: location.pathname === ${JSON.stringify(dashboardNamed(ctx, body.title).path)} || location.pathname.startsWith(${JSON.stringify(dashboardNamed(ctx, body.title).path + '/')}) })`, 'Is the dashboard open?');
    if (!here.onIt) await openDashboard(ctx, body.title);
    const states: Record<string, string | null> = {};
    for (const name of lights) states[name] = await ensureLight(ctx, name, body.state);
    return { states, done: Object.values(states).every((s) => s === body.state) };
  },

  async listShows(ctx: VerbContext, body?: { list?: string; lights?: string }): Promise<{ drawn: boolean; rows: string[]; matches: boolean }> {
    if (!body?.list) throw new Error('listShows needs the list');
    const wanted = (body.lights ?? '').split('|').filter(Boolean);
    const ready = `(s) => s.drawn && s.rows.length === ${wanted.length} && ${JSON.stringify(wanted)}.every((w) => s.rows.some((r) => r.includes(w)))`;
    const seen = await filterCard(ctx, body.list, ready);
    return { ...seen, matches: seen.drawn && seen.rows.length === wanted.length && wanted.every((w) => seen.rows.some((r) => r.includes(w))) };
  },

  // The card stays on the dashboard with nothing in it (or is gone entirely).
  async listState(ctx: VerbContext, body?: { list?: string; present?: boolean }): Promise<{ drawn: boolean; rows: string[]; matches: boolean }> {
    if (!body?.list) throw new Error('listState needs the list');
    const present = body.present === true;
    const seen = await filterCard(ctx, body.list, `(s) => s.drawn === ${present} && s.rows.length === 0`);
    return { ...seen, matches: seen.drawn === present && seen.rows.length === 0 };
  },

  // --- Markdown ----------------------------------------------------------------

  // Remember the page, so a later read can prove it was never reloaded.
  async markPage(ctx: VerbContext): Promise<{ marked: boolean }> {
    await waitFor(ctx, target('ha-markdown', { within: 'hui-markdown-card' }), 'Wait for the Markdown card', 15_000);
    await read(ctx, `() => { window.attestSamePage = true; return { ok: true }; }`, 'Remember this page');
    return { marked: true };
  },

  async sentenceSays(ctx: VerbContext, body?: { state?: string; samePage?: boolean }): Promise<{ text: string; matches: boolean; samePage: boolean }> {
    if (!body?.state) throw new Error('sentenceSays needs the state');
    const seen = await until<{ text: string; samePage: boolean }>(
      ctx,
      `(ha) => {
        ${DEEP_TEXT}
        const md = ha.deepAll('ha-markdown').filter(ha.visible).find((m) => deepText(m).includes('The kitchen light'));
        const text = md ? deepText(md).replace(/\\s+/g, ' ').trim() : '';
        return { done: text.includes('The kitchen light is ${body.state}.'), text, samePage: window.attestSamePage === true };
      }`,
      'Read the sentence',
      10_000,
    );
    const d = seen.data ?? { text: '', samePage: false };
    return { text: d.text, matches: seen.satisfied, samePage: body.samePage === true ? d.samePage : true };
  },

  async reload(ctx: VerbContext): Promise<{ reloaded: boolean }> {
    return { reloaded: await reloadPage(ctx, 'Reload the dashboard') };
  },

  // The HTML block's script did not run and left no script behind.
  async scriptInert(ctx: VerbContext): Promise<{ ran: boolean; scripts: number; notes: boolean; sentence: boolean }> {
    const seen = await until<{ ran: boolean; scripts: number; notes: boolean; sentence: boolean }>(
      ctx,
      `(ha) => {
        ${DEEP_TEXT}
        const md = ha.deepAll('ha-markdown').filter(ha.visible).find((m) => deepText(m).includes('The kitchen light'));
        const text = md ? deepText(md) : '';
        const root = md && md.shadowRoot ? md.shadowRoot : md;
        const scripts = md ? ha.deepAll('script', md).length : -1;
        return { done: !!md && text.includes('Notes below the script'), ran: window.attestMarkdownScript === 'ran', scripts, notes: text.includes('Notes below the script'), sentence: /The kitchen light is (on|off)\\./.test(text) };
      }`,
      'Check the HTML block',
      10_000,
    );
    return seen.data ?? { ran: false, scripts: -1, notes: false, sentence: false };
  },

  // --- Tile actions -------------------------------------------------------------

  async tapTileIcon(ctx: VerbContext, body?: { light?: string }): Promise<{ pressed: boolean }> {
    await pressTilePart(ctx, String(body?.light), 'ha-tile-icon', 'icon');
    return { pressed: true };
  },

  async tapTileBody(ctx: VerbContext, body?: { light?: string }): Promise<{ pressed: boolean }> {
    await pressTilePart(ctx, String(body?.light), '.background', 'card');
    return { pressed: true };
  },

  async closeDetails(ctx: VerbContext): Promise<{ closed: boolean }> {
    await key(ctx, 'Escape', 'Close the details');
    const gone = await until(ctx, `(ha) => ({ done: !(${MORE_INFO_OPEN})(ha) })`, 'Wait for the details to close', 10_000);
    return { closed: gone.satisfied };
  },

  // Press and keep still on the card past the hold time (HA's hold is 500 ms;
  // a drag by 0,0 presses, waits and lets go in place, about 0.6 s).
  async holdTileBody(ctx: VerbContext, body?: { light?: string }): Promise<{ pressed: boolean }> {
    const light = String(body?.light);
    const mark = await markOne(ctx, tilePart(light, '.background'), `Find the name of the tile for ${light}`);
    await drag(ctx, target(mark), { dx: 0, dy: 0 }, `Hold ${light}`);
    return { pressed: true };
  },

  // Home Assistant's own state of the light, once it settles on `state`.
  async lightIs(ctx: VerbContext, body?: { light?: string; state?: string }): Promise<{ state: string | null; matches: boolean }> {
    const state = await lightBecomes(ctx, String(body?.light), String(body?.state));
    return { state, matches: state === body?.state };
  },

  async detailsAre(ctx: VerbContext, body?: { open?: boolean }): Promise<{ open: boolean; matches: boolean }> {
    const want = body?.open === true;
    // A dialog that is going to open does so within a moment of the press.
    const seen = await until<{ open: boolean }>(ctx, `(ha) => { const open = (${MORE_INFO_OPEN})(ha); return { done: open === ${want}, open }; }`, `Wait for the details to be ${want ? 'open' : 'closed'}`, want ? 10_000 : 2_000);
    const open = seen.data?.open ?? false;
    return { open, matches: open === want };
  },

  // --- Automatic sections --------------------------------------------------------

  // Edit mode > the automatic section's menu > Convert to manual > confirm.
  // The section menu of the dashboard's last section is the automatic one
  // (the scenario adds it after the two hand-made sections).
  async convertSectionToManual(ctx: VerbContext): Promise<{ converted: boolean }> {
    await openDashboard(ctx, lastDashboard(ctx));
    await startEditing(ctx);
    const menu = await markOne(
      ctx,
      `(ha) => { const frames = ha.deepAll('hui-section-edit-mode').filter((f) => ha.visible(f) && f.hasAttribute('is-strategy')); return frames.flatMap((f) => ha.deepAll('div.section-actions > ha-dropdown > ha-icon-button', f).slice(0, 1)); }`,
      'Find the menu of the automatic section',
    );
    await press(ctx, target(menu), 'Open the automatic section menu');
    await press(ctx, target('ha-dropdown-item[value="convert_to_manual"]'), 'Choose Convert to manual');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Confirm the conversion');
    const gone = await until(ctx, `(ha) => ({ done: !ha.deepAll('hui-section-edit-mode').some((f) => f.hasAttribute('is-strategy')) })`, 'Wait for the section to become manual', 15_000);
    await stopEditing(ctx);
    return { converted: gone.satisfied };
  },

  // After a fresh load: the lights the third (converted) section shows.
  async convertedSectionHolds(ctx: VerbContext, body?: { first?: string; second?: string; absent?: string }): Promise<{ tiles: string[]; matches: boolean }> {
    const wanted = [body?.first, body?.second].filter((l): l is string => !!l);
    const absent = body?.absent ?? '';
    await openDashboard(ctx, lastDashboard(ctx));
    const seen = await until<{ tiles: string[] }>(
      ctx,
      `(ha) => {
        const view = ha.deepAll('hui-sections-view').find(ha.visible);
        const sections = view ? ha.deepAll('hui-section', view).filter(ha.visible) : [];
        const names = (sec) => ha.deepAll('hui-tile-card', sec).filter(ha.visible).map((t) => { const i = ha.deepAll('ha-tile-info', t)[0]; const s = i && i.querySelector('[slot="primary"]'); return String((i && (i.primary || (s && s.innerText))) || '').trim(); });
        const last = sections[sections.length - 1];
        const tiles = last ? names(last) : [];
        return { done: sections.length === 3 && ${JSON.stringify(wanted)}.every((w) => tiles.includes(w)), tiles };
      }`,
      'Read the converted section',
      15_000,
    );
    const d = seen.data ?? { tiles: [] };
    return { ...d, matches: seen.satisfied && !d.tiles.includes(absent) };
  },
};

export const verbsMeta = {
  dashboardFor: { title: 'Make a dashboard of the docs cards' },
  lightsTo: { title: 'Put the lights in a state from their tiles' },
  listShows: { title: 'Read the lights a list shows' },
  listState: { title: 'Read whether an empty list stays' },
  markPage: { title: 'Remember this page' },
  sentenceSays: { title: 'Read the status sentence' },
  reload: { title: 'Reload the dashboard' },
  scriptInert: { title: 'Check the HTML block did nothing' },
  tapTileIcon: { title: "Tap the tile's icon" },
  tapTileBody: { title: "Tap the tile's name" },
  lightIs: { title: 'Read the light' },
  detailsAre: { title: 'Read whether details are open' },
  convertSectionToManual: { title: 'Convert the automatic section to manual' },
  convertedSectionHolds: { title: 'Read the converted section' },
  closeDetails: { title: 'Close the details' },
  holdTileBody: { title: 'Hold the tile' },
};

