import type { VerbContext } from '@sageox/attest';

import {
  addDashboard,
  chooseCardType,
  createInAreas,
  closeRawEditor,
  dashboardNamed,
  dialogsSettled,
  lastDashboard,
  openDashboard,
  openRawEditor,
  rawEditorText,
  searchAndPick,
  setDashboardYaml,
  startEditing,
  stopEditing,
} from './dashboards.js';
import { goto, hover, observe, paste, press, read, target, type, until, waitFor } from './home.js';
import { clearRoom, deviceEntry, putDeviceInRoom } from './overview.js';

// The dashboard editor: add, change, rename, duplicate and delete cards and
// views, edit the whole dashboard as YAML, and what survives a reload or a
// restart. Dashboards are made per run (dashboards.ts) and filled through the
// Raw configuration editor when a scenario only needs them to exist.

const CARD_DIALOG = 'hui-dialog-edit-card';
const VIEW_DIALOG = 'hui-dialog-edit-view';

// The demo devices a scenario names, as dashboard cards. Entity ids stay here,
// in the driver; scenarios use the names people see.
const CARDS: Record<string, string[]> = {
  'Kitchen Lights': ['type: tile', 'entity: light.kitchen_lights'],
  'Ceiling Lights': ['type: tile', 'entity: light.ceiling_lights'],
  'Bed Light': ['type: tile', 'entity: light.bed_light'],
  // Demo Weather North is the demo weather with daily, twice-daily and
  // hourly forecasts; South has daily only.
  'Home weather': ['type: weather-forecast', 'entity: weather.demo_weather_north', 'name: Home weather', 'forecast_type: daily'],
  Hvac: ['type: thermostat', 'entity: climate.hvac'],
};

// Light cards (the round dimmer card), by the light's name.
const LIGHT_CARDS: Record<string, string[]> = {
  'Ceiling Lights': ['type: light', 'entity: light.ceiling_lights'],
};

function cardYaml(name: string, indent: string): string {
  const lines = name.startsWith('light card: ') ? LIGHT_CARDS[name.slice('light card: '.length)] : CARDS[name];
  if (!lines) throw new Error(`No card is known by the name "${name}"; known: ${Object.keys(CARDS).join(', ')}`);
  return lines.map((line, i) => `${indent}${i === 0 ? '- ' : '  '}${line}`).join('\n');
}

interface ViewSpec {
  title: string;
  heading?: string;
  cards: string[];
}

/** A sections dashboard: one section per view, an optional heading first. */
function dashboardYaml(views: ViewSpec[]): string {
  const out = ['views:'];
  for (const view of views) {
    out.push(`  - title: ${view.title}`, `    path: ${view.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, '    type: sections');
    if (!view.heading && view.cards.length === 0) {
      out.push('    sections: []');
      continue;
    }
    out.push('    sections:', '      - type: grid', '        cards:');
    if (view.heading) out.push('          - type: heading', `            heading: ${view.heading}`);
    for (const card of view.cards) out.push(cardYaml(card, '          '));
  }
  return `${out.join('\n')}\n`;
}

/** Cards drawn on the view that is showing now: the name each one shows. */
async function cardsShown(ctx: VerbContext): Promise<{ names: string[]; tiles: { name: string; state: string }[]; headings: string[] }> {
  return read(
    ctx,
    `(ha) => {
      const view = ha.deepAll('hui-sections-view, hui-masonry-view').find(ha.visible) || document;
      const firstLines = (el) => (el.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean);
      const tiles = ha.deepAll('hui-tile-card', view).filter(ha.visible).map((t) => {
        const info = ha.deepAll('ha-tile-info', t)[0];
        const slot = (n) => { const el = info && info.querySelector('[slot="' + n + '"]'); return el ? (el.innerText || '').trim() : ''; };
        return { name: (info && (info.primary || slot('primary'))) || '', state: (info && (info.secondary || slot('secondary'))) || '' };
      });
      const weather = ha.deepAll('hui-weather-forecast-card', view).filter(ha.visible).map((w) => {
        const name = ha.deepAll('.name, .name-state .name', w).map(ha.text).find(Boolean);
        return name || firstLines(ha.deepAll('ha-card', w)[0] || w)[0] || '';
      });
      const headings = ha.deepAll('hui-heading-card', view).filter(ha.visible).map((h) => ha.deepAll('h2, .title', h).map(ha.text).find(Boolean) || '');
      return { names: [...tiles.map((t) => t.name), ...weather, ...headings], tiles, headings };
    }`,
    'Read the cards on the dashboard',
  );
}

async function viewTitles(ctx: VerbContext): Promise<string[]> {
  const { titles } = await read<{ titles: string[] }>(
    ctx,
    `(ha) => ({ titles: ha.deepAll('ha-tab-group-tab', ha.deepAll('hui-root')[0] || document).filter(ha.visible).map((t) => ha.text(t).split('\\n')[0].trim()) })`,
    'Read the views of the dashboard',
  );
  return titles;
}

async function sectionHeadings(ctx: VerbContext): Promise<string[]> {
  const { headings } = await read<{ headings: string[] }>(
    ctx,
    `(ha) => {
      const view = ha.deepAll('hui-sections-view').find(ha.visible) || document;
      return { headings: ha.deepAll('hui-grid-section', view).filter(ha.visible).map((g) => ha.deepAll('hui-heading-card', g).flatMap((h) => ha.deepAll('*', h)).filter(ha.visible).map(ha.text).find((t) => t && !t.includes('\\n')) || '') };
    }`,
    'Read the sections',
  );
  return headings;
}

async function ensureEditing(ctx: VerbContext, given: string): Promise<void> {
  const { editing } = await read<{ editing: boolean }>(
    ctx,
    `(ha) => ({ editing: ha.deepAll('ha-button.exit-edit-mode').some(ha.visible) && location.pathname.startsWith(${JSON.stringify(dashboardNamed(ctx, given).path)}) })`,
    'Is the dashboard in edit mode?',
  );
  if (editing) return;
  await openDashboard(ctx, given);
  await startEditing(ctx);
}

// --- Layout: floors, rooms and sections ------------------------------------------

const SECTION_DIALOG = 'hui-dialog-edit-section';

// The card each named section holds in the layout scenario.
const SECTION_CARDS: Record<string, string> = { Kitchen: 'Kitchen Lights', 'Living room': 'Ceiling Lights' };

interface FloorPlan {
  floor: { name: string; id: string };
  rooms: Record<string, string>;
  moved: string[];
}

function floorPlan(ctx: VerbContext): FloorPlan {
  const raw = ctx.state.get('floorPlan');
  if (typeof raw !== 'string') throw new Error('No floor was made in this scenario: an earlier step must make one');
  return JSON.parse(raw) as FloorPlan;
}

function saveFloorPlan(ctx: VerbContext, plan: FloorPlan): void {
  ctx.state.set('floorPlan', JSON.stringify(plan));
}

/**
 * Give one element a marker so a target can name it: CSS cannot pick an
 * element by the text near it. `find` is page-side and returns the element.
 */
async function mark(ctx: VerbContext, find: string, what: string): Promise<string> {
  const marker = Math.random().toString(16).slice(2, 8);
  const found = await until(
    ctx,
    `(ha) => { const el = (${find})(ha); if (el) el.setAttribute('data-attest-mark', '${marker}'); return { done: !!el }; }`,
    `Find ${what}`,
    10_000,
  );
  if (!found.satisfied) throw new Error(`Could not find ${what}`);
  return `[data-attest-mark="${marker}"]`;
}

/**
 * The switch in the open dialog whose row says `text`. A row's words may sit
 * in its own shadow tree (form selectors), so they are read through it.
 */
function switchInRow(dialog: string, text: string): string {
  return `(ha) => {
    const words = (r) => [r.innerText || '', ...ha.deepAll('*', r).map((e) => e.innerText || '')].join(' ');
    const rows = ha.deepAll('ha-row-item, ha-settings-row, ha-formfield, ha-md-list-item, ha-selector-boolean', ha.deepAll('${dialog}')[0] || document)
      .filter((r) => ha.visible(r) && ha.deepAll('ha-switch', r).length === 1 && words(r).includes(${JSON.stringify(text)}));
    rows.sort((a, b) => words(a).length - words(b).length);
    return rows[0] ? ha.deepAll('ha-switch', rows[0])[0] : null;
  }`;
}

async function switchState(ctx: VerbContext, marked: string): Promise<boolean> {
  const { on } = await read<{ on: boolean }>(ctx, `(ha) => { const s = ha.deepAll('ha-switch${marked}')[0]; const input = s && ha.deepAll('input', s)[0]; return { on: !!(s && (s.checked || (input && input.checked))) }; }`, 'Read the switch');
  return on;
}

async function setSwitchInRow(ctx: VerbContext, dialog: string, text: string, wanted: boolean): Promise<void> {
  const marked = await mark(ctx, switchInRow(dialog, text), `the "${text}" switch`);
  if ((await switchState(ctx, marked)) !== wanted) await press(ctx, target(`ha-switch${marked}`), `Turn "${text}" ${wanted ? 'on' : 'off'}`);
}

/** The edit-mode frame of the section whose heading is `heading`. */
function sectionFrame(heading: string): string {
  return `(ha) => ha.deepAll('hui-section-edit-mode').filter(ha.visible).find((frame) =>
    ha.deepAll('hui-heading-card', frame).some((h) => ha.deepAll('h2, .title', h).map(ha.text).includes(${JSON.stringify(heading)})))`;
}

async function waitDialogClosed(ctx: VerbContext, dialog: string, what: string): Promise<void> {
  await until(ctx, `(ha) => ({ done: !ha.deepAll('${dialog}').flatMap((d) => ha.deepAll('ha-button, input', d)).some(ha.visible) })`, `Wait for ${what} to close`, 10_000);
  await dialogsSettled(ctx);
}

/**
 * Open the settings of the view showing now (the pencil on its tab). Under
 * load a step-back left by an earlier dialog can close it again as it
 * opens, so a second press follows if the settings did not stay open.
 */
async function openViewSettings(ctx: VerbContext, view: string): Promise<void> {
  const pencil = target('ha-icon-button.edit-icon.view', { within: 'hui-root' });
  const open = `(ha) => ({ done: ha.deepAll('${VIEW_DIALOG}').flatMap((d) => ha.deepAll('input[name="title"], ha-button', d)).some(ha.visible) })`;
  // In edit mode the selected tab carries the pencil, so pressing the tab
  // may already have opened the settings.
  if ((await until(ctx, open, `Are the settings of ${view} open?`, 1_000)).satisfied) return;
  await dialogsSettled(ctx);
  await press(ctx, pencil, `Edit the view ${view}`);
  if (!(await until(ctx, open, `Wait for the settings of ${view}`, 5_000)).satisfied) {
    await dialogsSettled(ctx);
    await press(ctx, pencil, `Edit the view ${view} again`);
    await until(ctx, open, `Wait for the settings of ${view}`, 10_000);
  }
}

/** Add card > By entity: search for the device and pick it. */
async function pickDeviceForCard(ctx: VerbContext, entity: string): Promise<void> {
  await press(ctx, target('button[aria-label="Add card"]', { within: 'hui-sections-view' }), 'Press Add card', 15_000);
  await waitFor(ctx, target('input', { within: 'hui-suggestion-entity-tree' }), 'Wait for the Add to dashboard dialog');
  await type(ctx, target('input', { within: 'hui-suggestion-entity-tree' }), entity, `Search for ${entity}`);
  await press(ctx, target('ha-list-item-button', { text: entity, within: 'hui-suggestion-entity-tree' }), `Pick ${entity}`);
  await waitFor(ctx, target('hui-suggestion-card', { within: 'hui-suggestion-picker' }), 'Wait for the suggested cards');
}

export const verbs = {
  // --- Givens: dashboards made for the scenario ------------------------------

  async dashboardOpenForEditing(ctx: VerbContext, body?: { title?: string }): Promise<{ title: string; path: string; editing: boolean }> {
    if (!body?.title) throw new Error('dashboardOpenForEditing needs the dashboard title');
    const { title, path } = await addDashboard(ctx, body.title, 'New dashboard from scratch');
    await openDashboard(ctx, body.title);
    await startEditing(ctx);
    return { title, path, editing: true };
  },

  async dashboardWithCards(ctx: VerbContext, body?: { title?: string; cards?: string[]; lightCards?: string[]; views?: string[]; heading?: string }): Promise<{ title: string; path: string; ready: boolean }> {
    if (!body?.title) throw new Error('dashboardWithCards needs the dashboard title');
    const cards = [...(body.lightCards ?? []).filter(Boolean).map((l) => `light card: ${l}`), ...(body.cards ?? []).filter(Boolean)];
    const views = (body.views ?? []).filter(Boolean);
    const specs: ViewSpec[] = views.length > 0 ? views.map((v, i) => ({ title: v, heading: i === 0 ? body.heading : undefined, cards: i === 0 ? cards : [] })) : [{ title: 'Home', heading: body.heading, cards }];
    const { title, path } = await addDashboard(ctx, body.title, 'New dashboard from scratch');
    await setDashboardYaml(ctx, body.title, dashboardYaml(specs));
    return { title, path, ready: true };
  },

  // --- Adding cards -----------------------------------------------------------

  async searchCardsForDevice(ctx: VerbContext, body?: { entity?: string; title?: string }): Promise<{ entity: string; searched: boolean }> {
    if (!body?.entity) throw new Error('searchCardsForDevice needs the device');
    await ensureEditing(ctx, body.title ?? lastDashboard(ctx));
    await pickDeviceForCard(ctx, body.entity);
    return { entity: body.entity, searched: true };
  },

  async previewsShown(ctx: VerbContext, body?: { entity?: string }): Promise<{ previews: string[]; fit: boolean }> {
    const entity = String(body?.entity);
    const { previews, showEntity } = await read<{ previews: string[]; showEntity: boolean }>(
      ctx,
      `(ha) => {
        const picker = ha.deepAll('hui-suggestion-picker')[0] || document;
        const cards = ha.deepAll('hui-suggestion-card', picker).filter(ha.visible);
        return {
          previews: cards.map((c) => (ha.deepAll('div.card-header', c)[0] ? ha.text(ha.deepAll('div.card-header', c)[0]) : '')),
          showEntity: cards.length > 0 && cards.every((c) => ha.deepAll('*', c).some((el) => ha.visible(el) && ha.text(el) === ${JSON.stringify(entity)})),
        };
      }`,
      'Read the suggested cards',
    );
    return { previews, fit: previews.length > 1 && showEntity };
  },

  async chooseSuggestion(ctx: VerbContext, body?: { card?: string }): Promise<{ card: string; added: boolean }> {
    const card = body?.card;
    if (!card) throw new Error('chooseSuggestion needs the card');
    // The suggestion's own button: an overlay covers the live preview.
    await press(ctx, target(`div.card[aria-label="${card}"]`, { within: 'hui-suggestion-picker' }), `Choose ${card}`);
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('hui-suggestion-picker').some(ha.visible) })`, 'Wait for the card to be added', 10_000);
    return { card, added: closed.satisfied };
  },

  async addTileFor(ctx: VerbContext, body?: { entity?: string; title?: string }): Promise<{ entity: string; added: boolean }> {
    if (!body?.entity || !body.title) throw new Error('addTileFor needs the device and the dashboard');
    await ensureEditing(ctx, body.title);
    await pickDeviceForCard(ctx, body.entity);
    await press(ctx, target('div.card[aria-label="Tile"]', { within: 'hui-suggestion-picker' }), 'Choose the tile');
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('hui-suggestion-picker').some(ha.visible) })`, 'Wait for the card to be added', 10_000);
    return { entity: body.entity, added: closed.satisfied };
  },

  async addCardByType(ctx: VerbContext, body?: { type?: string }): Promise<{ type: string; added: boolean }> {
    const kind = body?.type;
    if (!kind) throw new Error('addCardByType needs the card type');
    await press(ctx, target('button[aria-label="Add card"]', { within: 'hui-sections-view' }), 'Press Add card', 15_000);
    await chooseCardType(ctx, kind);
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: CARD_DIALOG }), 'Save the card');
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${CARD_DIALOG} ha-dialog, ${CARD_DIALOG}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for the card editor to close', 10_000);
    return { type: kind, added: closed.satisfied };
  },

  // A tile that fits a light shows it with its brightness: the state line
  // reads the brightness Home Assistant reports for it.
  async tileShowsBrightness(ctx: VerbContext, body?: { entity?: string }): Promise<{ shown: boolean; state: string; expected: string; matches: boolean }> {
    const entity = String(body?.entity);
    const home = await observe<{ percent: number | null }>(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((x) => x.attributes.friendly_name === ${JSON.stringify(entity)}); const b = s && s.attributes.brightness; return { done: true, percent: typeof b === 'number' ? Math.round(b / 255 * 100) : null }; }`,
      `Read ${entity}'s brightness`,
    );
    const expected = home.data?.percent === null || home.data?.percent === undefined ? '' : `${home.data.percent}%`;
    const { tiles } = await cardsShown(ctx);
    const tile = tiles.find((t) => t.name === entity);
    return { shown: !!tile, state: tile?.state ?? '', expected, matches: !!tile && expected !== '' && tile.state === expected };
  },

  async weatherCardShown(ctx: VerbContext): Promise<{ shown: boolean; temperatures: number }> {
    const drawn = await until<{ count: number; temperatures: number }>(
      ctx,
      `(ha) => {
        // The card's host can have no box of its own; its ha-card does.
        const cards = ha.deepAll('hui-weather-forecast-card').flatMap((c) => ha.deepAll('ha-card', c)).filter(ha.visible);
        const text = cards.map((c) => ha.deepAll('*', c).filter(ha.visible).map(ha.text).join(' ')).join(' ');
        const temperatures = (text.match(/-?\\d+(\\.\\d+)?\\s?°/g) || []).length;
        return { done: cards.length > 0 && temperatures > 0, count: cards.length, temperatures };
      }`,
      'Wait for the weather forecast card',
      15_000,
    );
    return { shown: drawn.satisfied, temperatures: drawn.data?.temperatures ?? 0 };
  },

  // --- Layout: sections, sizes, colors, automatic sections ------------------------

  // A floor and a room on it, both new (tagged per run), and a demo light put
  // in the room. The light is taken out again at the end of the scenario.
  async floorWithRoomAndLight(ctx: VerbContext, body?: { floor?: string; room?: string; light?: string }): Promise<{ floor: string; room: string; placed: boolean }> {
    if (!body?.floor || !body.room || !body.light) throw new Error('floorWithRoomAndLight needs the floor, the room and the light');
    const tagged = Math.random().toString(16).slice(2, 6);
    const floor = `${body.floor} ${tagged}`;
    const room = `${body.room} ${tagged}`;
    await createInAreas(ctx, 'floor', floor);
    await createInAreas(ctx, 'area', room, floor);
    const { id } = await read<{ id: string | null }>(
      ctx,
      `() => { const f = Object.values(document.querySelector('home-assistant').hass.floors || {}).find((x) => x.name === ${JSON.stringify(floor)}); return { id: f ? f.floor_id : null }; }`,
      `Find the floor ${floor}`,
    );
    if (!id) throw new Error(`The floor ${floor} was not created`);
    saveFloorPlan(ctx, { floor: { name: floor, id }, rooms: { [body.room]: room }, moved: [] });
    const placed = await putDeviceInRoom(ctx, body.light, room);
    saveFloorPlan(ctx, { ...floorPlan(ctx), moved: [body.light] });
    return { floor, room, placed };
  },

  async dashboardWithSections(ctx: VerbContext, body?: { title?: string; first?: string; second?: string }): Promise<{ title: string; editing: boolean }> {
    if (!body?.title || !body.first || !body.second) throw new Error('dashboardWithSections needs the dashboard and two sections');
    const section = (heading: string) => {
      const card = SECTION_CARDS[heading];
      if (!card) throw new Error(`No card is known for a section "${heading}"`);
      return ['      - type: grid', '        cards:', '          - type: heading', `            heading: ${heading}`, cardYaml(card, '          ')];
    };
    const yaml = ['views:', '  - title: Home', '    path: home', '    type: sections', '    sections:', ...section(body.first), ...section(body.second), ''].join('\n');
    const { title } = await addDashboard(ctx, body.title, 'New dashboard from scratch');
    await setDashboardYaml(ctx, body.title, yaml);
    await openDashboard(ctx, body.title);
    await startEditing(ctx);
    return { title, editing: true };
  },

  // In the card's editor, Layout: stop using the recommended size and fill
  // the section's width.
  async makeCardWider(ctx: VerbContext, body?: { section?: string }): Promise<{ card: string; saved: boolean }> {
    const card = SECTION_CARDS[String(body?.section)];
    if (!card) throw new Error(`No card is known for a section "${String(body?.section)}"`);
    await ensureEditing(ctx, lastDashboard(ctx));
    await press(ctx, target('hui-card-edit-mode', { text: card }), `Open the ${card} card`);
    await press(ctx, target('ha-tab-group-tab', { text: 'Layout', within: CARD_DIALOG }), 'Open Layout');
    await setSwitchInRow(ctx, CARD_DIALOG, 'Use recommended size', false);
    await setSwitchInRow(ctx, CARD_DIALOG, 'Always fill the section', true);
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: CARD_DIALOG }), 'Save the card');
    await waitDialogClosed(ctx, CARD_DIALOG, 'the card editor');
    return { card, saved: true };
  },

  // The section's menu > Edit > Appearance: a background, in a color, at
  // half opacity.
  async colorSection(ctx: VerbContext, body?: { section?: string; color?: string }): Promise<{ saved: boolean }> {
    const heading = String(body?.section);
    const color = body?.color ?? 'Blue';
    await ensureEditing(ctx, lastDashboard(ctx));
    const frame = await mark(ctx, sectionFrame(heading), `the section ${heading}`);
    await press(ctx, target('div.section-actions > ha-dropdown > ha-icon-button', { within: `hui-section-edit-mode${frame}` }), `Open the menu of ${heading}`);
    await press(ctx, target('ha-dropdown-item[value="edit"]'), 'Choose Edit');
    await press(ctx, target('ha-tab-group-tab', { text: 'Appearance', within: SECTION_DIALOG }), 'Open Appearance');
    await setSwitchInRow(ctx, SECTION_DIALOG, 'Display a colored background', true);
    await searchAndPick(ctx, target('ha-combo-box-item', { textIncludes: 'Color', within: SECTION_DIALOG }), '', color, 'the background color');
    await type(ctx, target('input[type="number"]', { within: SECTION_DIALOG }), '50', 'Opacity: 50 %');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: SECTION_DIALOG }), 'Save the section');
    await waitDialogClosed(ctx, SECTION_DIALOG, 'the section editor');
    return { saved: true };
  },

  // Create section > Automatic section > Entities, aimed at the floor in the
  // section's code view.
  async addAutomaticSection(ctx: VerbContext, body?: { floor?: string }): Promise<{ saved: boolean }> {
    const plan = floorPlan(ctx);
    if (!body?.floor || !plan.floor.name.startsWith(`${body.floor} `)) throw new Error(`No floor "${String(body?.floor)}" was made in this scenario`);
    await ensureEditing(ctx, lastDashboard(ctx));
    await press(ctx, target('button[aria-label="Create section"]', { within: 'hui-sections-view' }), 'Press Create section');
    await press(ctx, target('ha-list-item-button', { textIncludes: 'Automatic section', within: 'hui-dialog-create-section' }), 'Choose Automatic section');
    await press(ctx, target('div.option', { text: 'Entities', within: 'hui-dialog-select-section-strategy' }), 'Choose Entities');
    await press(ctx, target('ha-button', { text: 'Show code editor', within: SECTION_DIALOG }), 'Show the code editor');
    const yaml = ['strategy:', '  type: entities', '  entity_types:', '    - light', '  target:', `    floor_id: ${plan.floor.id}`, ''].join('\n');
    await paste(ctx, target('.cm-content', { within: SECTION_DIALOG }), yaml, `Aim it at the lights on ${plan.floor.name}`);
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: SECTION_DIALOG }), 'Save the section');
    await waitDialogClosed(ctx, SECTION_DIALOG, 'the section editor');
    return { saved: true };
  },

  // Read on a fresh load: the colored layer behind the section, and the
  // card's width against the section's.
  async sectionLooks(ctx: VerbContext, body?: { section?: string }): Promise<{ background: string; opacity: number; colored: boolean; cardShare: number; wider: boolean }> {
    const heading = String(body?.section);
    const card = SECTION_CARDS[heading];
    await openDashboard(ctx, lastDashboard(ctx));
    const seen = await until<{ background: string; opacity: number; cardShare: number }>(
      ctx,
      `(ha) => {
        const section = ha.deepAll('hui-section').filter(ha.visible).find((s) => ha.deepAll('hui-heading-card', s).some((h) => ha.deepAll('h2, .title', h).map(ha.text).includes(${JSON.stringify(heading)})));
        if (!section) return { done: false, background: '', opacity: 0, cardShare: 0 };
        const container = section.parentNode;
        const layer = container ? [...container.children].find((c) => c.tagName === 'HUI-SECTION-BACKGROUND') : null;
        const style = layer ? getComputedStyle(layer) : null;
        const tileName = (t) => { const i = ha.deepAll('ha-tile-info', t)[0]; const s = i && i.querySelector('[slot="primary"]'); return String((i && i.primary) || (s && s.innerText) || '').trim(); };
        const tile = ha.deepAll('hui-tile-card', section).find((t) => tileName(t) === ${JSON.stringify(card)});
        const box = section.getBoundingClientRect();
        const cardShare = tile ? Math.round(tile.getBoundingClientRect().width / box.width * 100) / 100 : 0;
        const background = style ? style.backgroundColor : '';
        const opacity = style ? Number(style.opacity) : 0;
        return { done: !!layer && cardShare > 0.9, background, opacity, cardShare };
      }`,
      `Read the section ${heading}`,
      15_000,
    );
    const d = seen.data ?? { background: '', opacity: 0, cardShare: 0 };
    const colored = d.background !== '' && d.background !== 'rgba(0, 0, 0, 0)' && d.opacity > 0 && d.opacity < 1;
    return { ...d, colored, wider: d.cardShare > 0.9 };
  },

  // Every light Home Assistant has on the floor (in a room on it), against
  // the lights the automatic section shows.
  async floorLightsShown(ctx: VerbContext, body?: { light?: string }): Promise<{ expected: string[]; shown: string[]; missing: string[]; all: boolean; includesNew: boolean }> {
    const plan = floorPlan(ctx);
    const newest = body?.light ?? null;
    await openDashboard(ctx, lastDashboard(ctx));
    const seen = await until<{ expected: string[]; shown: string[] }>(
      ctx,
      `(ha) => {
        const hass = document.querySelector('home-assistant').hass;
        const rooms = Object.values(hass.areas).filter((a) => a.floor_id === ${JSON.stringify(plan.floor.id)}).map((a) => a.area_id);
        const expected = Object.values(hass.entities).filter((e) => e.entity_id.startsWith('light.') && !e.hidden && rooms.includes(e.area_id || (e.device_id && hass.devices[e.device_id] ? hass.devices[e.device_id].area_id : null)))
          .map((e) => hass.states[e.entity_id] ? hass.states[e.entity_id].attributes.friendly_name : e.entity_id);
        const manual = ['Kitchen', 'Living room'];
        const automatic = ha.deepAll('hui-section').filter(ha.visible).filter((s) => !ha.deepAll('hui-heading-card', s).some((h) => ha.deepAll('h2, .title', h).map(ha.text).some((t) => manual.includes(t))));
        const shown = automatic.flatMap((s) => ha.deepAll('hui-tile-card', s)).filter(ha.visible).map((t) => { const i = ha.deepAll('ha-tile-info', t)[0]; return i ? String(i.primary || (i.querySelector('[slot="primary"]') || {}).innerText || '').trim() : ''; });
        const all = expected.length > 0 && expected.every((n) => shown.includes(n));
        return { done: all && (${JSON.stringify(newest)} === null || shown.includes(${JSON.stringify(newest)})), expected, shown };
      }`,
      'Read the automatic section',
      15_000,
    );
    const d = seen.data ?? { expected: [], shown: [] };
    const missing = d.expected.filter((n) => !d.shown.includes(n));
    return { ...d, missing, all: d.expected.length > 0 && missing.length === 0, includesNew: newest === null || d.shown.includes(newest) };
  },

  async moveLightIntoRoom(ctx: VerbContext, body?: { light?: string; room?: string }): Promise<{ light: string; placed: boolean }> {
    const plan = floorPlan(ctx);
    const room = plan.rooms[String(body?.room)];
    if (!body?.light || !room) throw new Error(`No room "${String(body?.room)}" was made in this scenario`);
    const placed = await putDeviceInRoom(ctx, body.light, room);
    saveFloorPlan(ctx, { ...plan, moved: [...plan.moved, body.light] });
    ctx.state.set('newestLight', body.light);
    return { light: body.light, placed };
  },

  async newestLightShown(ctx: VerbContext): Promise<{ light: string; shown: boolean }> {
    const light = ctx.state.get('newestLight');
    if (typeof light !== 'string') throw new Error('No light was moved into a room in this scenario');
    const seen = await verbs.floorLightsShown(ctx, { light });
    return { light, shown: seen.includesNew };
  },

  // Leaves the demo lights as the scenario found them: in no room.
  async takeLightsOut(ctx: VerbContext): Promise<{ lights: string[]; out: boolean }> {
    const plan = floorPlan(ctx);
    let out = true;
    for (const light of plan.moved) {
      const { id, area } = await deviceEntry(ctx, light);
      if (area) await clearRoom(ctx, light, id);
      out = out && (await deviceEntry(ctx, light)).area === null;
    }
    return { lights: plan.moved, out };
  },

  // --- Taking control of a dashboard Home Assistant keeps up to date ----------

  // The pencil on a ready-made dashboard opens its options; "Take control" in
  // their menu asks once more, offering to start empty or keep the cards.
  async takeControl(ctx: VerbContext, body?: { title?: string }): Promise<{ title: string; editing: boolean; empty: boolean }> {
    if (!body?.title) throw new Error('takeControl needs the dashboard');
    const { title } = await openDashboard(ctx, body.title);
    await press(ctx, target('button[aria-label^="Edit dashboard"]'), 'Edit the dashboard');
    const options = 'dialog-dashboard-strategy-editor';
    await press(ctx, target('ha-icon-button[slot="trigger"]', { within: options }), 'Open the menu of the dashboard options', 15_000);
    await press(ctx, target('ha-dropdown-item', { text: 'Take control', within: options }), 'Choose Take control');
    const question = 'hui-dialog-save-config';
    await press(ctx, target('ha-switch', { text: 'Start with an empty dashboard', within: question }), 'Start with an empty dashboard');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Take control', within: question }), 'Press Take control');
    await waitFor(ctx, target('ha-button.exit-edit-mode', { text: 'Done' }), 'Wait for the dashboard to open for editing', 15_000);
    const { cards } = await read<{ cards: number }>(
      ctx,
      `(ha) => ({ cards: ha.deepAll('hui-sections-view, hui-masonry-view').filter(ha.visible).flatMap((v) => ha.deepAll('hui-card', v)).filter(ha.visible).length })`,
      'Count the cards left on the dashboard',
    );
    return { title, editing: true, empty: cards === 0 };
  },

  // Add card > By card > Tile, then the tile's own entity picker: type part
  // of the name and pick the light from the list (the path
  // home-assistant/frontend#55511 broke). An empty dashboard needs a section
  // to hold the card first.
  async addTileBySearch(ctx: VerbContext, body?: { entity?: string; title?: string }): Promise<{ entity: string; chosen: boolean }> {
    if (!body?.entity || !body.title) throw new Error('addTileBySearch needs the light and the dashboard');
    await ensureEditing(ctx, body.title);
    const { canAdd } = await read<{ canAdd: boolean }>(
      ctx,
      `(ha) => ({ canAdd: ha.deepAll('hui-sections-view').flatMap((v) => ha.deepAll('button[aria-label="Add card"]', v)).some(ha.visible) })`,
      'Is there a section to add a card to?',
    );
    if (!canAdd) {
      await press(ctx, target('button[aria-label="Create section"]', { within: 'hui-sections-view' }), 'Press Create section');
      await press(ctx, target('ha-list-item-button', { textIncludes: 'Manual section', within: 'hui-dialog-create-section' }), 'Choose Manual section');
    }
    await press(ctx, target('button[aria-label="Add card"]', { within: 'hui-sections-view' }), 'Press Add card', 15_000);
    await chooseCardType(ctx, 'Tile');
    const field = target('ha-combo-box-item', { within: 'ha-entity-picker' });
    await waitFor(ctx, field, 'Wait for the tile card editor');
    await searchAndPick(ctx, field, body.entity.split(' ')[0], body.entity, 'the entity picker');
    const chosen = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('ha-entity-picker', ha.deepAll('${CARD_DIALOG}')[0] || document).flatMap((p) => ha.deepAll('ha-combo-box-item', p)).filter(ha.visible).some((i) => (i.innerText || '').includes(${JSON.stringify(body.entity)})) })`,
      `Wait for ${body.entity} to show as the card's entity`,
      10_000,
    );
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: CARD_DIALOG }), 'Save the card');
    await until(ctx, `(ha) => ({ done: !ha.deepAll('${CARD_DIALOG}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for the card editor to close', 10_000);
    return { entity: body.entity, chosen: chosen.satisfied };
  },

  // --- Saving, reloading ------------------------------------------------------

  async saveDashboard(ctx: VerbContext): Promise<{ saved: boolean }> {
    await stopEditing(ctx);
    return { saved: true };
  },

  async tileOnDashboard(ctx: VerbContext, body?: { entity?: string; title?: string; fresh?: boolean }): Promise<{ entity: string; shown: boolean }> {
    if (!body?.entity || !body.title) throw new Error('tileOnDashboard needs the device and the dashboard');
    if (body.fresh) await openDashboard(ctx, body.title);
    const drawn = await until(
      ctx,
      `(ha) => {
        const view = ha.deepAll('hui-sections-view, hui-masonry-view').find(ha.visible);
        const names = view ? ha.deepAll('hui-tile-card', view).filter(ha.visible).map((t) => { const i = ha.deepAll('ha-tile-info', t)[0]; const s = i && i.querySelector('[slot="primary"]'); return (i && (i.primary || (s && s.innerText))) || ''; }) : [];
        return { done: names.map((n) => String(n).trim()).includes(${JSON.stringify(body.entity)}), names };
      }`,
      `Look for the ${body.entity} tile`,
      15_000,
    );
    await waitFor(ctx, target('hui-root'), 'The dashboard');
    return { entity: body.entity, shown: drawn.satisfied };
  },

  // --- Editing as YAML --------------------------------------------------------

  async openYaml(ctx: VerbContext, body?: { title?: string; fresh?: boolean }): Promise<{ yaml: boolean }> {
    const given = body?.title ?? lastDashboard(ctx);
    if (body?.fresh) {
      await openDashboard(ctx, given);
      await startEditing(ctx);
    } else {
      await ensureEditing(ctx, given);
    }
    await openRawEditor(ctx);
    return { yaml: true };
  },

  async renameCardInYaml(ctx: VerbContext, body?: { from?: string; to?: string }): Promise<{ renamed: boolean }> {
    if (!body?.from || !body.to) throw new Error('renameCardInYaml needs the old and new names');
    const before = await rawEditorText(ctx);
    const pattern = new RegExp(`(name:\\s*)${body.from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'm');
    if (!pattern.test(before)) throw new Error(`The YAML has no card named "${body.from}"`);
    await paste(ctx, target('.cm-content', { within: 'hui-editor' }), before.replace(pattern, `$1${body.to}`), `Rename ${body.from} to ${body.to}`);
    return { renamed: true };
  },

  // Back to the visual editor: save what was typed, close the YAML.
  async backToVisual(ctx: VerbContext): Promise<{ back: boolean }> {
    await press(ctx, target('ha-button', { text: 'Save', within: 'hui-editor' }), 'Save the YAML');
    const saved = await until(ctx, `(ha) => { const save = ha.deepAll('ha-button', ha.deepAll('hui-editor')[0] || document).find((b) => ha.text(b) === 'Save'); return { done: !!save && ha.disabled(save) }; }`, 'Wait for the YAML to be saved', 10_000);
    if (!saved.satisfied) throw new Error('The YAML editor never finished saving');
    await closeRawEditor(ctx);
    return { back: true };
  },

  async cardInEditor(ctx: VerbContext, body?: { card?: string }): Promise<{ card: string; shown: boolean; names: string[] }> {
    const card = String(body?.card);
    const drawn = await until<{ names: string[] }>(
      ctx,
      `(ha) => {
        const view = ha.deepAll('hui-sections-view, hui-masonry-view').find(ha.visible);
        const names = view ? ha.deepAll('hui-card', view).filter(ha.visible).flatMap((c) => ha.deepAll('*', c).filter(ha.visible).map(ha.text)).filter((t) => t && !t.includes('\\n')) : [];
        return { done: names.includes(${JSON.stringify(card)}), names: [...new Set(names)].slice(0, 30) };
      }`,
      `Look for the card ${card}`,
      10_000,
    );
    return { card, shown: drawn.satisfied, names: drawn.data?.names ?? [] };
  },

  async yamlShows(ctx: VerbContext, body?: { text?: string }): Promise<{ shows: boolean }> {
    const text = await rawEditorText(ctx);
    return { shows: new RegExp(`name:\\s*${String(body?.text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'm').test(text) };
  },

  // --- Renaming ---------------------------------------------------------------

  async renameView(ctx: VerbContext, body?: { title?: string; from?: string; to?: string }): Promise<{ renamed: boolean }> {
    if (!body?.from || !body.to) throw new Error('renameView needs the view and the new name');
    await ensureEditing(ctx, body.title ?? lastDashboard(ctx));
    await press(ctx, target('ha-tab-group-tab', { text: body.from, within: 'hui-root' }), `Go to the view ${body.from}`);
    await openViewSettings(ctx, body.from);
    await type(ctx, target('input[name="title"]', { within: VIEW_DIALOG }), body.to, 'Type the new view name');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: VIEW_DIALOG }), 'Save the view');
    await waitFor(ctx, target('ha-tab-group-tab', { text: body.to, within: 'hui-root' }), `Wait for the view ${body.to}`);
    return { renamed: true };
  },

  async renameHeading(ctx: VerbContext, body?: { title?: string; from?: string; to?: string }): Promise<{ renamed: boolean }> {
    if (!body?.from || !body.to) throw new Error('renameHeading needs the heading and the new name');
    await ensureEditing(ctx, body.title ?? lastDashboard(ctx));
    // In edit mode a card opens its editor when pressed.
    await press(ctx, target('hui-card-edit-mode', { text: body.from }), `Open the heading ${body.from}`);
    await type(ctx, target('input[name="heading"]', { within: CARD_DIALOG }), body.to, 'Type the new heading');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: CARD_DIALOG }), 'Save the heading');
    await waitFor(ctx, target('hui-card-edit-mode', { text: body.to }), `Wait for the heading ${body.to}`);
    return { renamed: true };
  },

  // A dashboard with a single view shows no tabs; its views are listed as
  // tabs in the editor, which is where a person reads them then.
  async viewListed(ctx: VerbContext, body?: { title?: string; view?: string }): Promise<{ views: string[]; listed: boolean }> {
    if (!body?.title || !body.view) throw new Error('viewListed needs the dashboard and the view');
    await openDashboard(ctx, body.title);
    let views = await viewTitles(ctx);
    if (views.length === 0) {
      await startEditing(ctx);
      views = await viewTitles(ctx);
      await stopEditing(ctx);
    }
    return { views, listed: views.includes(body.view) };
  },

  async headingOnView(ctx: VerbContext, body?: { title?: string; view?: string; heading?: string }): Promise<{ headings: string[]; shown: boolean }> {
    if (!body?.view || !body.heading) throw new Error('headingOnView needs the view and heading');
    await openDashboard(ctx, body.title ?? lastDashboard(ctx));
    // With one view there are no tabs: the dashboard opens on it.
    if ((await viewTitles(ctx)).length > 0) await press(ctx, target('ha-tab-group-tab', { text: body.view, within: 'hui-root' }), `Go to the view ${body.view}`);
    const drawn = await until<{ headings: string[] }>(
      ctx,
      `(ha) => { const view = ha.deepAll('hui-sections-view').find(ha.visible); const headings = view ? ha.deepAll('hui-heading-card', view).filter(ha.visible).flatMap((h) => ha.deepAll('*', h).filter(ha.visible).map(ha.text)) : []; return { done: headings.includes(${JSON.stringify(body.heading)}), headings }; }`,
      `Look for the heading ${body.heading}`,
      10_000,
    );
    return { headings: drawn.data?.headings ?? [], shown: drawn.satisfied };
  },

  // --- Deleting, undo, redo ---------------------------------------------------

  // A card's own menu shows only while the pointer rests on the card: point
  // at it, open the menu, Delete.
  async deleteCard(ctx: VerbContext, body?: { title?: string; card?: string }): Promise<{ deleted: boolean }> {
    if (!body?.card) throw new Error('deleteCard needs the card');
    await ensureEditing(ctx, body.title ?? lastDashboard(ctx));
    const cards = await cardsShown(ctx);
    if (!cards.names.includes(body.card)) throw new Error(`The card "${body.card}" is not on the view (found ${JSON.stringify(cards.names)})`);
    await hover(ctx, target('hui-card-edit-mode', { textIncludes: body.card }), `Point at the ${body.card} card`);
    await press(ctx, target('ha-dropdown.more > ha-icon-button', { within: 'hui-card-edit-mode:hover' }), "Open the card's menu");
    await press(ctx, target('ha-dropdown-item', { text: 'Delete' }), 'Choose Delete');
    // Some releases ask before deleting a card.
    const asked = await until(ctx, `(ha) => ({ done: ha.deepAll('dialog-box').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Check whether HA asks first', 2_000);
    if (asked.satisfied) await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Confirm the deletion');
    const gone = await until(ctx, `(ha) => ({ done: !ha.deepAll('hui-weather-forecast-card, hui-tile-card').filter(ha.visible).length })`, `Wait for ${body.card} to go`, 10_000);
    return { deleted: gone.satisfied };
  },

  // In edit mode a card opens its editor when pressed; the tile editor's
  // entity field is a picker: open it, search, pick.
  async changeTileEntity(ctx: VerbContext, body?: { title?: string; from?: string; to?: string }): Promise<{ changed: boolean; preview: string[] }> {
    if (!body?.from || !body.to) throw new Error('changeTileEntity needs the current and the new device');
    await ensureEditing(ctx, body.title ?? lastDashboard(ctx));
    await press(ctx, target('hui-card-edit-mode', { text: body.from }), `Open the ${body.from} card`);
    await waitFor(ctx, target('ha-entity-picker', { within: CARD_DIALOG }), 'Wait for the card editor');
    await press(ctx, target('button.trigger', { within: 'ha-entity-picker' }), 'Open the entity picker');
    await waitFor(ctx, target('ha-list-item-option', { within: 'ha-picker-combo-box' }), 'Wait for the list of entities');
    await type(ctx, target('input', { within: 'ha-picker-combo-box' }), body.to, `Search for ${body.to}`);
    await press(ctx, target('ha-list-item-option', { text: body.to }), `Pick ${body.to}`);
    const preview = await until<{ lines: string[] }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${CARD_DIALOG}')[0];
        const tile = dialog && ha.deepAll('hui-tile-card', dialog).find(ha.visible);
        const info = tile && ha.deepAll('ha-tile-info', tile)[0];
        const slot = (n) => { const el = info && info.querySelector('[slot="' + n + '"]'); return el ? (el.innerText || '').trim() : ''; };
        const lines = info ? [String(info.primary || slot('primary')), String(info.secondary || slot('secondary'))] : [];
        return { done: lines[0] === ${JSON.stringify(body.to)}, lines };
      }`,
      'Wait for the preview to show the new light',
      10_000,
    );
    ctx.state.set('cardPreview', JSON.stringify(preview.data?.lines ?? []));
    return { changed: preview.satisfied, preview: preview.data?.lines ?? [] };
  },

  async previewShows(ctx: VerbContext, body?: { entity?: string }): Promise<{ shows: boolean }> {
    const lines = JSON.parse(String(ctx.state.get('cardPreview') ?? '[]')) as string[];
    return { shows: lines[0] === body?.entity };
  },

  async saveCard(ctx: VerbContext): Promise<{ saved: boolean }> {
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: CARD_DIALOG }), 'Save the card');
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${CARD_DIALOG}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for the card editor to close', 10_000);
    return { saved: closed.satisfied };
  },

  // The tile as drawn on the dashboard after a fresh load, against the
  // preview the editor showed.
  async savedMatchesPreview(ctx: VerbContext, body?: { entity?: string }): Promise<{ saved: string[]; preview: string[]; same: boolean }> {
    const preview = JSON.parse(String(ctx.state.get('cardPreview') ?? '[]')) as string[];
    await openDashboard(ctx, lastDashboard(ctx));
    const { tiles } = await cardsShown(ctx);
    const tile = tiles.find((t) => t.name === body?.entity);
    const saved = tile ? [tile.name, tile.state] : [];
    return { saved, preview, same: saved.length === 2 && saved[0] === preview[0] && saved[1] === preview[1] };
  },

  // --- Sections: duplicate, copy to another dashboard (2026.11) ---------------

  async copySectionTo(ctx: VerbContext, body?: { heading?: string; target?: string; view?: string }): Promise<{ pasted: boolean }> {
    if (!body?.heading || !body.target) throw new Error('copySectionTo needs the section and the dashboard to paste into');
    const source = lastDashboard(ctx);
    await ensureEditing(ctx, source);
    const sections = await sectionHeadings(ctx);
    if (sections.length !== 1 || sections[0] !== body.heading) throw new Error(`copySectionTo expects the one section "${body.heading}" on the view (found ${JSON.stringify(sections)})`);
    await press(ctx, target('div.section-actions > ha-dropdown > ha-icon-button'), 'Open the section menu');
    await press(ctx, target('ha-dropdown-item[value="copy"]'), 'Choose Copy');
    await stopEditing(ctx);
    await openDashboard(ctx, body.target);
    await startEditing(ctx);
    await press(ctx, target('button[aria-label="Create section"]', { within: 'hui-sections-view' }), 'Press Create section');
    await press(ctx, target('ha-list-item-button', { textIncludes: 'Paste section', within: 'hui-dialog-create-section' }), 'Choose Paste section');
    const pasted = await until(ctx, `(ha) => ({ done: ha.deepAll('hui-heading-card').filter(ha.visible).some((h) => ha.deepAll('*', h).some((el) => ha.visible(el) && ha.text(el) === ${JSON.stringify(body.heading)})) })`, `Wait for ${body.heading} on ${body.target}`, 10_000);
    await stopEditing(ctx);
    return { pasted: pasted.satisfied };
  },

  async duplicateSection(ctx: VerbContext, body?: { heading?: string }): Promise<{ duplicated: boolean }> {
    if (!body?.heading) throw new Error('duplicateSection needs the section');
    await ensureEditing(ctx, lastDashboard(ctx));
    const sections = await sectionHeadings(ctx);
    if (sections.length !== 1 || sections[0] !== body.heading) throw new Error(`duplicateSection expects the one section "${body.heading}" on the view (found ${JSON.stringify(sections)})`);
    await press(ctx, target('div.section-actions > ha-dropdown > ha-icon-button'), 'Open the section menu');
    await press(ctx, target('ha-dropdown-item[value="duplicate"]'), 'Choose Duplicate');
    const two = await until(ctx, `(ha) => ({ done: ha.deepAll('hui-section, hui-grid-section').filter(ha.visible).length >= 2 })`, 'Wait for the copy of the section', 10_000);
    await stopEditing(ctx);
    return { duplicated: two.satisfied };
  },

  // Each section of the view, after a fresh load: its heading and its tiles.
  async sectionsOn(ctx: VerbContext, body?: { title?: string; heading?: string; card?: string }): Promise<{ sections: { heading: string; tiles: string[] }[]; matching: number }> {
    await openDashboard(ctx, body?.title ?? lastDashboard(ctx));
    const { sections } = await read<{ sections: { heading: string; tiles: string[] }[] }>(
      ctx,
      `(ha) => {
        const view = ha.deepAll('hui-sections-view').find(ha.visible) || document;
        const grids = ha.deepAll('hui-grid-section', view).filter(ha.visible);
        return { sections: grids.map((g) => ({
          heading: ha.deepAll('hui-heading-card', g).flatMap((h) => ha.deepAll('*', h)).filter(ha.visible).map(ha.text).find((t) => t && !t.includes('\\n')) || '',
          tiles: ha.deepAll('hui-tile-card', g).filter(ha.visible).map((t) => { const i = ha.deepAll('ha-tile-info', t)[0]; const s = i && i.querySelector('[slot="primary"]'); return String((i && (i.primary || (s && s.innerText))) || '').trim(); }),
        })) };
      }`,
      'Read the sections of the dashboard',
    );
    const matching = sections.filter((sec) => sec.heading === body?.heading && (!body?.card || sec.tiles.includes(body.card))).length;
    return { sections, matching };
  },

  async undo(ctx: VerbContext): Promise<{ pressed: boolean }> {
    await press(ctx, target('ha-icon-button#button-undo', { within: 'hui-root' }), 'Undo');
    return { pressed: true };
  },

  async redo(ctx: VerbContext): Promise<{ pressed: boolean }> {
    await press(ctx, target('ha-icon-button#button-redo', { within: 'hui-root' }), 'Redo');
    return { pressed: true };
  },

  async cardShownNow(ctx: VerbContext, body?: { card?: string }): Promise<{ shown: boolean; names: string[] }> {
    const card = String(body?.card);
    const drawn = await until<{ names: string[]; shown: boolean }>(
      ctx,
      `(ha) => {
        const view = ha.deepAll('hui-sections-view, hui-masonry-view').find(ha.visible);
        const names = view ? ha.deepAll('hui-card', view).filter(ha.visible).flatMap((c) => ha.deepAll('*', c).filter(ha.visible).map(ha.text)).filter((t) => t && !t.includes('\\n')) : [];
        return { done: true, names: [...new Set(names)].slice(0, 30), shown: names.includes(${JSON.stringify(card)}) };
      }`,
      `Look for ${card}`,
      2_000,
    );
    await waitFor(ctx, target('hui-root'), 'The dashboard now');
    return { shown: drawn.data?.shown === true, names: drawn.data?.names ?? [] };
  },

  async deleteView(ctx: VerbContext, body?: { title?: string; view?: string }): Promise<{ deleted: boolean }> {
    if (!body?.view) throw new Error('deleteView needs the view');
    await ensureEditing(ctx, body.title ?? lastDashboard(ctx));
    await press(ctx, target('ha-tab-group-tab', { text: body.view, within: 'hui-root' }), `Go to the view ${body.view}`);
    await openViewSettings(ctx, body.view);
    await press(ctx, target('ha-button', { text: 'Delete view', within: VIEW_DIALOG }), 'Press Delete view');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Confirm the deletion');
    const gone = await until(ctx, `(ha) => ({ done: !ha.deepAll('ha-tab-group-tab', ha.deepAll('hui-root')[0] || document).filter(ha.visible).some((t) => ha.text(t).split('\\n')[0].trim() === ${JSON.stringify(body.view)}) })`, `Wait for ${body.view} to go`, 20_000);
    return { deleted: gone.satisfied };
  },

  // --- Someone without admin rights -------------------------------------------

  async openSharedDashboard(ctx: VerbContext, body?: { path?: string; title?: string }): Promise<{ opened: boolean }> {
    if (!body?.path) throw new Error('openSharedDashboard needs the address the owner shared');
    await goto(ctx, body.path, `Open ${String(body.title)}`);
    const drawn = await until(ctx, `(ha) => ({ done: ha.deepAll('hui-sections-view, hui-masonry-view').some(ha.visible) })`, 'Wait for the dashboard', 20_000);
    await waitFor(ctx, target('hui-root'), String(body.title));
    return { opened: drawn.satisfied };
  },

  async tileShownHere(ctx: VerbContext, body?: { entity?: string }): Promise<{ shown: boolean }> {
    const { tiles } = await cardsShown(ctx);
    return { shown: tiles.some((t) => t.name === body?.entity) };
  },

  async editOffered(ctx: VerbContext): Promise<{ pencil: boolean; menuEdit: boolean }> {
    const { pencil, menuEdit } = await read<{ pencil: boolean; menuEdit: boolean }>(
      ctx,
      `(ha) => {
        const root = ha.deepAll('hui-root')[0] || document;
        return {
          pencil: ha.deepAll('button[aria-label^="Edit dashboard"]', root).some(ha.visible),
          menuEdit: ha.deepAll('ha-dropdown-item', root).some((i) => /Edit dashboard/.test(ha.text(i))),
        };
      }`,
      'Look for a way to edit the dashboard',
    );
    return { pencil, menuEdit };
  },
};

export const verbsMeta = {
  floorWithRoomAndLight: { title: 'Make a floor with a room holding a light' },
  dashboardWithSections: { title: 'Make a dashboard with two sections' },
  makeCardWider: { title: 'Make a card fill its section' },
  colorSection: { title: 'Give a section a colored background' },
  addAutomaticSection: { title: 'Add an automatic section for the lights on a floor' },
  sectionLooks: { title: 'Read the section background and card width' },
  floorLightsShown: { title: 'Compare the automatic section with the lights on the floor' },
  moveLightIntoRoom: { title: 'Move a light into a room on the floor' },
  newestLightShown: { title: 'Look for the newly moved light in the automatic section' },
  takeLightsOut: { title: 'Take the lights out of the room again' },
  takeControl: { title: 'Take control of a ready-made dashboard' },
  addTileBySearch: { title: "Add a tile card and pick its light in the card's entity picker" },
  dashboardOpenForEditing: { title: 'Make a dashboard and start editing it' },
  dashboardWithCards: { title: 'Make a dashboard with cards' },
  searchCardsForDevice: { title: 'Add a card by searching for the device' },
  previewsShown: { title: 'Read the suggested cards' },
  chooseSuggestion: { title: 'Choose a suggested card' },
  addTileFor: { title: 'Add a tile for a device' },
  addCardByType: { title: 'Add a card by its type' },
  tileShowsBrightness: { title: 'Check the tile shows the brightness' },
  weatherCardShown: { title: 'Look for the weather forecast card' },
  saveDashboard: { title: 'Save the dashboard' },
  tileOnDashboard: { title: 'Look for the tile on the dashboard' },
  openYaml: { title: 'Open the dashboard as YAML' },
  renameCardInYaml: { title: 'Rename a card in the YAML' },
  backToVisual: { title: 'Back to the visual editor' },
  cardInEditor: { title: 'Look for the card in the editor' },
  yamlShows: { title: 'Read the YAML' },
  renameView: { title: 'Rename a view' },
  renameHeading: { title: 'Rename a section heading' },
  viewListed: { title: 'Read the views' },
  headingOnView: { title: 'Look for the section heading' },
  deleteCard: { title: 'Delete a card' },
  changeTileEntity: { title: 'Change which device a tile shows' },
  previewShows: { title: 'Read the card preview' },
  saveCard: { title: 'Save the card' },
  savedMatchesPreview: { title: 'Compare the saved card with its preview' },
  copySectionTo: { title: 'Copy a section to another dashboard' },
  duplicateSection: { title: 'Duplicate a section' },
  sectionsOn: { title: 'Read the sections of a dashboard' },
  undo: { title: 'Undo' },
  redo: { title: 'Redo' },
  cardShownNow: { title: 'Look for the card now' },
  deleteView: { title: 'Delete a view' },
  openSharedDashboard: { title: 'Open the dashboard' },
  tileShownHere: { title: 'Look for the tile' },
  editOffered: { title: 'Look for a way to edit' },
};
