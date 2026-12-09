import type { VerbContext } from '@sageox/attest';

import { addDashboard, chooseCardType, dashboardNamed, lastDashboard, openDashboard, setDashboardYaml, startEditing, stopEditing } from './dashboards.js';
import { PHONE_SCREEN, attachFile, capture, drag, goto, hover, key, press, read, setSlider, setViewport, target, type, until, waitFor, wheel } from './home.js';

// The input every Home Assistant area relies on beyond a click and typing:
// dragging, sliders, the mouse wheel, hovering, the screen size, and files
// from the person's computer. Each verb here proves one of the shared
// helpers in home.ts on a real Home Assistant screen
// (features/common/harness-input.feature); area modules use the helpers
// themselves.

// Demo devices a step names, as Home Assistant knows them. Entity ids stay in
// the driver; scenarios use the names people see.
const LIGHTS: Record<string, string> = {
  'Kitchen Lights': 'light.kitchen_lights',
  'Ceiling Lights': 'light.ceiling_lights',
  'Bed Light': 'light.bed_light',
};
const SENSORS: Record<string, string> = {
  'Outside Temperature': 'sensor.outside_temperature',
};

function known(table: Record<string, string>, name: string | undefined, what: string): string {
  const id = name ? table[name] : undefined;
  if (!name || !id) throw new Error(`No ${what} is known by the name "${String(name)}"; known: ${Object.keys(table).join(', ')}`);
  return id;
}

/** A dashboard card in edit mode (the wrapper that carries its drag and menu), by the name its tile shows. */
function editableCard(name: string) {
  return target('hui-card-edit-mode', { text: name });
}

// Tile names on the view that is showing, in reading order (rows top to
// bottom, then left to right): the order a person sees them in.
const TILE_ORDER = `(ha) => {
  const view = ha.deepAll('hui-sections-view, hui-masonry-view').find(ha.visible) || document;
  const tiles = ha.deepAll('hui-tile-card', view).filter(ha.visible).map((tile) => {
    const info = ha.deepAll('ha-tile-info', tile)[0];
    const slot = info && info.querySelector('[slot="primary"]');
    const name = String((info && (info.primary || (slot && slot.innerText))) || '').trim();
    const box = tile.getBoundingClientRect();
    return { name, top: Math.round(box.top), left: Math.round(box.left) };
  });
  tiles.sort((a, b) => a.top - b.top || a.left - b.left);
  return { names: tiles.map((t) => t.name) };
}`;

// Whether the edit overlay of the card showing `name` (its edit button and
// menu) is drawn: HA fades it in only while the pointer is over the card.
function cardMenuShown(name: string): string {
  return `(ha) => {
    const card = ha.deepAll('hui-card-edit-mode').find((c) => ha.deepAll('ha-tile-info', c).some((i) => {
      const slot = i.querySelector('[slot="primary"]');
      return String(i.primary || (slot && slot.innerText) || '').trim() === ${JSON.stringify(name)};
    }));
    const overlay = card && card.shadowRoot ? card.shadowRoot.querySelector('.card-overlay') : null;
    const shown = !!overlay && Number(getComputedStyle(overlay).opacity) > 0.5;
    return { done: shown, found: !!card, shown };
  }`;
}

// The history chart's own zoom bar: its two handles say which part of the
// time range is showing (0-100), and Reset zoom is offered once zoomed.
const ZOOM_BAR = `(ha) => {
  const handle = (label) => {
    const el = ha.deepAll('[role="slider"]').filter(ha.visible).find((s) => s.getAttribute('aria-label') === label);
    return el ? Number(el.getAttribute('aria-valuenow')) : null;
  };
  const reset = ha.deepAll('button[aria-label="Reset zoom"]').find(ha.visible);
  const start = handle('Start of the visible part');
  const end = handle('End of the visible part');
  const resetOffered = !!reset && !ha.disabled(reset);
  return { done: start !== null && end !== null, start, end, resetOffered };
}`;

// HA's frontend switches to its narrow layout at this width and below
// (home-assistant-main's `(max-width: 870px)` media query).
const NARROW_BELOW_PX = 870;

// Narrow layout: HA hides the sidebar in a modal drawer and shows a menu
// button in the toolbar; wide layout docks the sidebar beside the page.
const LAYOUT = `(ha) => {
  const drawer = ha.deepAll('ha-drawer')[0];
  const sidebar = ha.deepAll('ha-sidebar')[0];
  const box = sidebar ? sidebar.getBoundingClientRect() : null;
  const sidebarShown = !!box && box.width > 0 && box.right > 0 && ha.visible(sidebar);
  return {
    width: innerWidth,
    height: innerHeight,
    modal: !!drawer && drawer.type === 'modal',
    open: !!drawer && drawer.open === true,
    sidebarShown,
    menuButton: ha.deepAll('ha-menu-button').some(ha.visible),
  };
}`;

const MEDIA_MANAGE = 'dialog-media-manage';
// A person presses Delete at most twice before giving up on it.
const DELETE_ATTEMPTS = 2;

// The confirmation dialog has stopped animating in: a press during the
// opening animation is what a person cannot do (the button is still moving).
const DIALOG_BOX_SETTLED = `(ha) => {
  const box = ha.deepAll('dialog-box').find((d) => ha.deepAll('ha-button', d).some(ha.visible));
  const moving = !!box && ha.deepAll('*', box).some((el) => el.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getTiming().iterations !== Infinity));
  return { done: !!box && !moving };
}`;

// Where a deletion stands in Media management: the photo's row, whether it is
// still ticked (the header offers "Delete N" instead of "Add media"), and
// whether the question to delete is still showing.
function mediaDeletion(photo: string): string {
  return `(ha) => {
    const dialog = ha.deepAll('${MEDIA_MANAGE}')[0];
    const rows = dialog ? ha.deepAll('ha-check-list-item', dialog).filter(ha.visible).map((i) => (i.innerText || '').trim()) : [];
    const listed = rows.includes(${JSON.stringify(photo)});
    const ticked = !!dialog && ha.deepAll('ha-button', dialog).some((b) => ha.visible(b) && /^Delete\\b/.test(ha.text(b)));
    const asking = ha.deepAll('dialog-box').some((d) => ha.deepAll('ha-button', d).some(ha.visible));
    const uploadOffered = !!dialog && ha.deepAll('ha-media-upload-button', dialog).some(ha.visible);
    return { done: !!dialog && uploadOffered && !listed && !asking, listed, ticked, asking };
  }`;
}

const QUICK_BAR = 'ha-quick-bar';

interface QuickRows {
  [key: string]: string[] | boolean;
  open: boolean;
  rows: string[];
  active: string[];
}

// Quick search's result rows as drawn, by their first line, and the ones the
// keyboard highlights: the list marks its active row `active` while the
// caret stays in the search box (virtual focus).
const QUICK_ROWS = `(ha) => {
  const bar = ha.deepAll('${QUICK_BAR}')[0];
  const picker = bar ? ha.deepAll('ha-picker-combo-box', bar)[0] : null;
  // A row is an option that may wrap a combo-box item: read the outer ones,
  // and the active mark from either, once per row.
  const options = picker ? ha.deepAll('ha-list-item-option', picker).filter(ha.visible) : [];
  const drawn = options.length ? options : picker ? ha.deepAll('ha-combo-box-item', picker).filter(ha.visible) : [];
  const first = (row) => (ha.text(row).split('\\n').map((l) => l.trim()).filter(Boolean)[0] || '');
  const marked = drawn.filter((row) => row.hasAttribute('active') || row.active === true || ha.deepAll('[active]', row).length > 0);
  const active = [...new Set(marked.map(first))];
  return { open: !!picker && ha.visible(picker), rows: drawn.map(first).slice(0, 20), active };
}`;

// The entity details dialog: whether it shows, and the name in its header.
const MORE_INFO_SHOWN = `(ha) => {
  const dialog = ha.deepAll('ha-more-info-dialog')[0];
  const header = dialog ? ha.deepAll('ha-dialog-header, .title, .breadcrumb', dialog).filter(ha.visible).map(ha.text).join(' ') : '';
  const shown = !!dialog && ha.deepAll('ha-dialog-header, ha-icon-button', dialog).some(ha.visible);
  return { shown, title: header.replace(/\\s+/g, ' ').trim() };
}`;

function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string' || value === '') throw new Error(`No ${what} was recorded: an earlier step must find it`);
  return value;
}

/** The rows the Media management dialog lists now. */
async function mediaListed(ctx: VerbContext, label: string): Promise<string[]> {
  const { names } = await read<{ names: string[] }>(
    ctx,
    `(ha) => ({ names: ha.deepAll('ha-check-list-item', ha.deepAll('${MEDIA_MANAGE}')[0] || document).filter(ha.visible).map((i) => (i.innerText || '').trim()) })`,
    label,
  );
  return names;
}

export const verbs = {
  // --- Drag: rearrange cards ---------------------------------------------------

  // Drag one card in front of another while editing the dashboard. A sections
  // dashboard saves each move as it is made; Done leaves edit mode.
  async dragCardInFrontOf(ctx: VerbContext, body?: { title?: string; card?: string; before?: string }): Promise<{ dragged: boolean; nativeDrag: boolean; orderWhileEditing: string[] }> {
    const { title, card, before } = body ?? {};
    if (!title || !card || !before) throw new Error('dragCardInFrontOf needs the dashboard, the card to move and the card to put it in front of');
    await openDashboard(ctx, title);
    await startEditing(ctx);
    await waitFor(ctx, editableCard(card), `Wait for the "${card}" card`);
    // The top-left of the other card: SortableJS puts the dragged card
    // before a card when it is let go over that card's leading half.
    const { nativeDrag } = await drag(ctx, editableCard(card), editableCard(before), `Drag "${card}" in front of "${before}"`, { at: { x: 0.25, y: 0.25 } });
    const order = await until<{ names: string[] }>(
      ctx,
      `(ha) => { const { names } = (${TILE_ORDER})(ha); return { done: names.indexOf(${JSON.stringify(card)}) >= 0 && names.indexOf(${JSON.stringify(card)}) < names.indexOf(${JSON.stringify(before)}), names }; }`,
      'Wait for the cards to settle in their new order',
      5_000,
    );
    await stopEditing(ctx);
    return { dragged: order.satisfied, nativeDrag, orderWhileEditing: order.data?.names ?? [] };
  },

  // The cards on the dashboard showing now, in reading order. Reads in
  // place, so it follows a reload without navigating away.
  async cardOrder(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ names: string[]; inOrder: boolean }> {
    const { first, second } = body ?? {};
    if (!first || !second) throw new Error('cardOrder needs the two cards in the order expected');
    const seen = await until<{ names: string[] }>(
      ctx,
      `(ha) => { const { names } = (${TILE_ORDER})(ha); return { done: names.includes(${JSON.stringify(first)}) && names.includes(${JSON.stringify(second)}), names }; }`,
      'Read the order of the cards',
      15_000,
    );
    await waitFor(ctx, target('hui-tile-card'), 'The cards on the dashboard');
    const names = seen.data?.names ?? [];
    return { names, inOrder: names.indexOf(first) >= 0 && names.indexOf(first) < names.indexOf(second) };
  },

  // --- Slider: dim a light from its tile card --------------------------------

  async dashboardWithDimmer(ctx: VerbContext, body?: { title?: string; light?: string }): Promise<{ title: string; path: string; ready: boolean }> {
    if (!body?.title) throw new Error('dashboardWithDimmer needs the dashboard title');
    const entity = known(LIGHTS, body.light, 'light');
    const yaml = [
      'views:',
      '  - title: Home',
      '    path: home',
      '    type: sections',
      '    sections:',
      '      - type: grid',
      '        cards:',
      '          - type: tile',
      `            entity: ${entity}`,
      '            features:',
      '              - type: light-brightness',
      '',
    ].join('\n');
    const { title, path } = await addDashboard(ctx, body.title, 'New dashboard from scratch');
    await setDashboardYaml(ctx, body.title, yaml);
    return { title, path, ready: true };
  },

  // Drag the brightness slider on the light's tile card. The dashboard holds
  // that one tile (dashboardWithDimmer), so its slider is the only one.
  async slideBrightness(ctx: VerbContext, body?: { light?: string; percent?: number | string }): Promise<{ light: string; value: number | null; reached: boolean }> {
    const light = body?.light;
    const percent = Number(body?.percent);
    if (!light || !Number.isFinite(percent)) throw new Error('slideBrightness needs the light and the brightness in percent');
    await openDashboard(ctx, lastDashboard(ctx));
    const tile = target('ha-card', { text: light, within: 'hui-tile-card' });
    await waitFor(ctx, tile, `Wait for the ${light} tile`);
    const slider = target('ha-control-slider', { within: 'hui-tile-card' });
    const { value } = await setSlider(ctx, slider, percent, `Slide the ${light} brightness to ${percent}%`);
    // A pixel lands on the nearest whole percent either side.
    return { light, value, reached: value !== null && Math.abs(value - percent) <= 1 };
  },

  // --- Wheel: zoom a history chart -----------------------------------------------

  async zoomHistory(ctx: VerbContext, body?: { sensor?: string }): Promise<{ sensor: string; beforeStart: number | null; beforeEnd: number | null }> {
    const sensor = body?.sensor ?? '';
    const entity = known(SENSORS, sensor, 'sensor');
    await goto(ctx, `/history?entity_id=${entity}`, `Open the history of ${sensor}`);
    const chart = target('ha-chart-base', { within: 'ha-panel-history' });
    await waitFor(ctx, chart, `Wait for the ${sensor} chart`, 20_000);
    const before = await until<{ start: number | null; end: number | null }>(ctx, ZOOM_BAR, 'Read the part of the chart showing', 10_000);
    // Three notches up with Control held: HA's charts zoom only with it held
    // and scroll the page otherwise.
    await wheel(ctx, chart, { deltaY: -300, modifiers: ['Control'] }, `Zoom into the ${sensor} chart with the mouse wheel`);
    return { sensor, beforeStart: before.data?.start ?? null, beforeEnd: before.data?.end ?? null };
  },

  // The chart's zoom bar now covers less than the whole range, and HA offers
  // to reset the zoom.
  async historyZoomed(ctx: VerbContext): Promise<{ start: number | null; end: number | null; narrower: boolean; resetOffered: boolean }> {
    const after = await until<{ start: number | null; end: number | null; resetOffered: boolean }>(
      ctx,
      `(ha) => { const bar = (${ZOOM_BAR})(ha); return { ...bar, done: bar.done && (bar.start > 0 || bar.end < 100) && bar.resetOffered }; }`,
      'Wait for the chart to show a shorter stretch of time',
      10_000,
    );
    await waitFor(ctx, target('button[aria-label="Reset zoom"]'), 'The zoomed chart');
    const start = after.data?.start ?? null;
    const end = after.data?.end ?? null;
    return { start, end, narrower: start !== null && end !== null && end - start < 100, resetOffered: after.data?.resetOffered === true };
  },

  // --- Hover: a card's menu appears only under the pointer -------------------

  async pointAtCard(ctx: VerbContext, body?: { title?: string; card?: string }): Promise<{ card: string; hiddenBefore: boolean; shownOnHover: boolean }> {
    const { title, card } = body ?? {};
    if (!title || !card) throw new Error('pointAtCard needs the dashboard and the card');
    await openDashboard(ctx, title);
    await startEditing(ctx);
    await waitFor(ctx, editableCard(card), `Wait for the "${card}" card`);
    const before = await read<{ found: boolean; shown: boolean }>(ctx, cardMenuShown(card), `Is the "${card}" card's menu showing yet?`);
    await hover(ctx, editableCard(card), `Point at the "${card}" card`);
    const after = await until(ctx, cardMenuShown(card), `Wait for the "${card}" card's menu`, 5_000);
    return { card, hiddenBefore: before.found && !before.shown, shownOnHover: after.satisfied };
  },

  // Press the menu button of the card under the pointer. Without the hover
  // there is no such card, and the button cannot be pressed: HA leaves it
  // transparent to the mouse.
  async openHoveredCardMenu(ctx: VerbContext): Promise<{ opened: boolean }> {
    await press(ctx, target('ha-dropdown.more > ha-icon-button', { within: 'hui-card-edit-mode:hover' }), "Open the card's menu");
    const open = await until(ctx, `(ha) => ({ done: ha.deepAll('ha-dropdown-item').some(ha.visible) })`, "Wait for the card's menu", 5_000);
    return { opened: open.satisfied };
  },

  async cardMenuOffers(ctx: VerbContext, body?: { choice?: string }): Promise<{ choices: string[]; offers: boolean }> {
    const choice = body?.choice;
    if (!choice) throw new Error('cardMenuOffers needs the menu choice');
    await waitFor(ctx, target('ha-dropdown-item', { text: choice }), `The card's menu offers ${choice}`);
    const { choices } = await read<{ choices: string[] }>(ctx, `(ha) => ({ choices: ha.deepAll('ha-dropdown-item').filter(ha.visible).map((i) => (i.innerText || '').trim()) })`, "Read the card's menu");
    return { choices, offers: choices.includes(choice) };
  },

  // --- Viewport: a phone-sized screen and back ---------------------------------

  async phoneScreen(ctx: VerbContext): Promise<{ width: number; height: number }> {
    return setViewport(ctx, PHONE_SCREEN, `Show Home Assistant on a phone-sized screen (${PHONE_SCREEN.width} x ${PHONE_SCREEN.height})`);
  },

  async wideScreen(ctx: VerbContext): Promise<{ width: number; height: number; wide: boolean }> {
    const size = await setViewport(ctx, null, 'Show Home Assistant on a wide screen again');
    return { ...size, wide: size.width > NARROW_BELOW_PX };
  },

  async sidebarFolded(ctx: VerbContext): Promise<{ folded: boolean; width: number }> {
    const seen = await until<{ width: number }>(ctx, `(ha) => { const l = (${LAYOUT})(ha); return { ...l, done: l.modal && !l.open && !l.sidebarShown && l.menuButton }; }`, 'Wait for the narrow layout', 10_000);
    await waitFor(ctx, target('ha-menu-button'), 'The menu button in place of the sidebar');
    return { folded: seen.satisfied, width: Number(seen.data?.width) };
  },

  async openSidebarFromMenu(ctx: VerbContext): Promise<{ pressed: boolean }> {
    await press(ctx, target('ha-menu-button'), 'Press the menu button');
    return { pressed: true };
  },

  async sidebarOverPage(ctx: VerbContext): Promise<{ over: boolean; items: string[] }> {
    const seen = await until(ctx, `(ha) => { const l = (${LAYOUT})(ha); return { ...l, done: l.modal && l.open && l.sidebarShown }; }`, 'Wait for the sidebar to slide in', 10_000);
    await waitFor(ctx, target('ha-sidebar'), 'The sidebar over the page');
    const { items } = await read<{ items: string[] }>(
      ctx,
      `(ha) => ({ items: ha.deepAll('ha-list-item-button, ha-md-list-item', ha.deepAll('ha-sidebar')[0] || document).filter(ha.visible).map((i) => (i.innerText || '').trim()).filter(Boolean) })`,
      'Read the sidebar',
    );
    return { over: seen.satisfied, items };
  },

  async sidebarBeside(ctx: VerbContext): Promise<{ beside: boolean; width: number }> {
    const seen = await until<{ width: number }>(ctx, `(ha) => { const l = (${LAYOUT})(ha); return { ...l, done: !l.modal && l.sidebarShown && !l.menuButton }; }`, 'Wait for the wide layout', 10_000);
    await waitFor(ctx, target('ha-sidebar'), 'The sidebar beside the page');
    return { beside: seen.satisfied, width: Number(seen.data?.width) };
  },

  // --- Keys: pick a quick search result with the arrows and Enter, close with Escape

  // Settings > Search, narrowed to Entities, then the text typed in its box.
  // While searching, the top match is highlighted for Enter to pick.
  async quickSearchEntities(ctx: VerbContext, body?: { text?: string }): Promise<{ open: boolean; first: string; rows: string[] }> {
    const text = body?.text;
    if (!text) throw new Error('quickSearchEntities needs the text to search for');
    await goto(ctx, '/config/dashboard', 'Open Settings');
    const button = target('#button-quick-bar', { within: 'ha-config-dashboard' });
    await waitFor(ctx, button, 'Wait for the search button', 20_000);
    await press(ctx, button, 'Press Search');
    // The chip first: pressed after typing, it would hold the keyboard focus.
    await press(ctx, target('ha-filter-chip', { text: 'Entities', within: QUICK_BAR }), 'Narrow the search to Entities', 10_000);
    await type(ctx, target('input', { within: 'ha-input-search[appearance="outlined"]' }), text, `Type "${text}"`);
    const seen = await until<QuickRows>(ctx, `(ha) => { const r = (${QUICK_ROWS})(ha); return { ...r, done: r.open && r.rows.length > 1 && r.active.length === 1 }; }`, 'Wait for the top match to be highlighted', 10_000);
    await waitFor(ctx, target('ha-picker-combo-box', { within: QUICK_BAR }), `Results for "${text}"`);
    const first = seen.data?.active[0] ?? '';
    ctx.state.set('quickSearchFirst', first);
    return { open: seen.satisfied, first, rows: seen.data?.rows ?? [] };
  },

  // ArrowDown, to whatever has focus: the search box the person just typed in.
  async quickSearchArrowDown(ctx: VerbContext): Promise<{ pressed: boolean }> {
    await key(ctx, 'ArrowDown', 'Press the down arrow');
    return { pressed: true };
  },

  // The highlight left the top match for the row right below it.
  async quickSearchHighlight(ctx: VerbContext): Promise<{ first: string; highlighted: string; expected: string; movedDown: boolean }> {
    const first = remembered(ctx, 'quickSearchFirst', 'top match');
    const seen = await until<QuickRows>(ctx, `(ha) => { const r = (${QUICK_ROWS})(ha); return { ...r, done: r.active.length === 1 && r.active[0] !== ${JSON.stringify(first)} }; }`, 'Wait for the highlight to move', 5_000);
    await waitFor(ctx, target('ha-picker-combo-box', { within: QUICK_BAR }), 'The highlighted result');
    const rows = seen.data?.rows ?? [];
    const highlighted = seen.data?.active[0] ?? '';
    const expected = rows[rows.indexOf(first) + 1] ?? '';
    ctx.state.set('quickSearchChosen', highlighted);
    return { first, highlighted, expected, movedDown: seen.satisfied && highlighted !== '' && highlighted === expected };
  },

  async quickSearchEnter(ctx: VerbContext): Promise<{ pressed: boolean }> {
    await key(ctx, 'Enter', 'Press Enter');
    return { pressed: true };
  },

  // Enter opened the details of the highlighted entity.
  async quickSearchDetailsOpen(ctx: VerbContext): Promise<{ chosen: string; title: string; opened: boolean }> {
    const chosen = remembered(ctx, 'quickSearchChosen', 'highlighted result');
    const seen = await until<{ title: string }>(
      ctx,
      `(ha) => { const d = (${MORE_INFO_SHOWN})(ha); return { ...d, done: d.shown && d.title.includes(${JSON.stringify(chosen)}) }; }`,
      `Wait for the details of ${chosen}`,
      10_000,
    );
    await waitFor(ctx, target('span.title', { within: 'ha-more-info-dialog' }), `The details of ${chosen}`);
    return { chosen, title: seen.data?.title ?? '', opened: seen.satisfied };
  },

  // Escape, to whatever has focus: the details dialog Enter opened.
  async escapeDetails(ctx: VerbContext): Promise<{ pressed: boolean }> {
    await key(ctx, 'Escape', 'Press Escape');
    return { pressed: true };
  },

  async detailsClosed(ctx: VerbContext): Promise<{ closed: boolean }> {
    const seen = await until(ctx, `(ha) => { const d = (${MORE_INFO_SHOWN})(ha); return { done: !d.shown }; }`, 'Wait for the details to close', 10_000);
    await capture(ctx, 'The details closed');
    return { closed: seen.satisfied };
  },

  // --- Files: a photo from the person's computer on a picture card ------------

  // Add card > By card > Picture, then Image path > My media > Manage > Add
  // media, which opens the computer's file chooser; the photo comes from the
  // corpus (tests/bdd/acceptance/fixtures/). Then pick it and save the card.
  async addPictureCardWithUpload(ctx: VerbContext, body?: { photo?: string }): Promise<{ photo: string; listedBefore: boolean; uploaded: boolean; previewed: boolean }> {
    const photo = body?.photo;
    if (!photo) throw new Error('addPictureCardWithUpload needs the photo file name');
    const editor = 'hui-dialog-edit-card';
    await press(ctx, target('button[aria-label="Add card"]', { within: 'hui-sections-view' }), 'Press Add card', 15_000);
    await chooseCardType(ctx, 'Picture');
    await press(ctx, target('ha-card', { within: 'ha-media-item-picker' }), 'Open the image path', 15_000);
    await press(ctx, target('ha-card', { text: 'My media', within: 'ha-media-player-browse' }), 'Open My media', 15_000);
    await press(ctx, target('ha-media-manage-button'), 'Press Manage', 15_000);
    const upload = target('ha-button', { text: 'Add media', within: 'dialog-media-manage' });
    await waitFor(ctx, upload, 'Wait for Media management');
    // A copy left by an earlier run is overwritten by the upload (same name).
    const listedBefore = (await mediaListed(ctx, 'Read what My media holds')).includes(photo);
    await attachFile(ctx, upload, photo, `Add ${photo} from the computer`);
    const listed = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('ha-check-list-item', ha.deepAll('${MEDIA_MANAGE}')[0] || document).filter(ha.visible).some((i) => (i.innerText || '').trim() === ${JSON.stringify(photo)}) })`,
      `Wait for ${photo} to be uploaded`,
      20_000,
    );
    await press(ctx, target('button[aria-label="Close"]', { within: 'dialog-media-manage' }), 'Close Media management');
    await press(ctx, target('ha-card', { text: photo, within: 'ha-media-player-browse' }), `Pick ${photo}`, 15_000);
    await waitFor(ctx, target('ha-card', { text: photo, within: 'ha-media-item-picker' }), `Wait for ${photo} as the image path`);
    const preview = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('img', ha.deepAll('hui-picture-card', ha.deepAll('${editor}')[0] || document)[0] || document).some((i) => ha.visible(i) && i.complete && i.naturalWidth > 0 && decodeURIComponent(i.src).includes(${JSON.stringify(photo)})) })`,
      `Wait for the preview of ${photo}`,
      15_000,
    );
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: editor }), 'Save the card');
    await until(ctx, `(ha) => ({ done: !ha.deepAll('${editor}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for the card editor to close', 10_000);
    await stopEditing(ctx);
    return { photo, listedBefore, uploaded: listed.satisfied, previewed: preview.satisfied };
  },

  // The dashboard, freshly loaded, draws the picture card with that photo.
  async pictureOnDashboard(ctx: VerbContext, body?: { title?: string; photo?: string }): Promise<{ shown: boolean; width: number }> {
    const { title, photo } = body ?? {};
    if (!title || !photo) throw new Error('pictureOnDashboard needs the dashboard and the photo');
    await goto(ctx, dashboardNamed(ctx, title).path, `Open ${title} afresh`);
    const drawn = await until<{ width: number }>(
      ctx,
      `(ha) => {
        const img = ha.deepAll('img', ha.deepAll('hui-picture-card').find(ha.visible) || document).find((i) => ha.visible(i) && decodeURIComponent(i.src).includes(${JSON.stringify(photo)}));
        return { done: !!img && img.complete && img.naturalWidth > 0, width: img ? img.naturalWidth : 0 };
      }`,
      `Wait for ${photo} on the dashboard`,
      20_000,
    );
    await waitFor(ctx, target('hui-picture-card'), `${photo} on the dashboard`);
    return { shown: drawn.satisfied, width: Number(drawn.data?.width ?? 0) };
  },

  // Media > My media > Manage: tick the photo, Delete, confirm. The question
  // is answered only once its dialog has finished opening. If the photo
  // is still ticked and "Delete 1" still offered with no question showing (a
  // press that did not register under load), it is pressed again, as a person
  // would; `attempts` says how many it took.
  async deleteMedia(ctx: VerbContext, body?: { photo?: string }): Promise<{ photo: string; deleted: boolean; attempts: number }> {
    const photo = body?.photo;
    if (!photo) throw new Error('deleteMedia needs the photo file name');
    await goto(ctx, '/media-browser/browser', 'Open Media');
    await press(ctx, target('ha-card', { text: 'My media', within: 'ha-media-player-browse' }), 'Open My media', 15_000);
    await press(ctx, target('ha-media-manage-button'), 'Press Manage', 15_000);
    const row = target('ha-check-list-item', { text: photo, within: MEDIA_MANAGE });
    await waitFor(ctx, row, `Wait for ${photo} in My media`, 15_000);
    await press(ctx, row, `Tick ${photo}`);
    let attempts = 0;
    let deleted = false;
    while (attempts < DELETE_ATTEMPTS && !deleted) {
      attempts += 1;
      await press(ctx, target('ha-button', { textIncludes: 'Delete', within: MEDIA_MANAGE }), attempts === 1 ? 'Press Delete' : 'Press Delete again');
      const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
      await waitFor(ctx, confirm, 'Wait for the question to delete');
      await until(ctx, DIALOG_BOX_SETTLED, 'Wait for the question to finish opening', 5_000);
      await press(ctx, confirm, 'Confirm the deletion');
      const after = await until<{ listed: boolean; ticked: boolean; asking: boolean }>(ctx, mediaDeletion(photo), `Wait for ${photo} to leave My media`, 10_000);
      deleted = after.satisfied;
      // Only the stuck case is pressed again; anything else is reported as is.
      if (!deleted && !(after.data?.listed && after.data.ticked && !after.data.asking)) break;
    }
    await waitFor(ctx, target('ha-button', { text: 'Add media', within: MEDIA_MANAGE }), 'My media after the deletion');
    return { photo, deleted, attempts };
  },
};

export const verbsMeta = {
  dragCardInFrontOf: { title: 'Drag a card in front of another' },
  cardOrder: { title: 'Read the order of the cards' },
  dashboardWithDimmer: { title: 'Make a dashboard with a dimmer tile' },
  slideBrightness: { title: "Slide a light's brightness on its tile" },
  zoomHistory: { title: 'Zoom a history chart with the mouse wheel' },
  historyZoomed: { title: 'Check the history chart zoomed in' },
  pointAtCard: { title: 'Point at a card' },
  openHoveredCardMenu: { title: "Open the pointed card's menu" },
  cardMenuOffers: { title: "Read the card's menu" },
  phoneScreen: { title: 'Show a phone-sized screen' },
  wideScreen: { title: 'Show a wide screen' },
  sidebarFolded: { title: 'Check the sidebar folded away' },
  openSidebarFromMenu: { title: 'Open the sidebar from the menu button' },
  sidebarOverPage: { title: 'Check the sidebar slid in' },
  sidebarBeside: { title: 'Check the sidebar sits beside the page' },
  quickSearchEntities: { title: 'Search the entities in quick search' },
  quickSearchArrowDown: { title: 'Press the down arrow in quick search' },
  quickSearchHighlight: { title: 'Check which quick search result is highlighted' },
  quickSearchEnter: { title: 'Press Enter in quick search' },
  quickSearchDetailsOpen: { title: 'Check the details of the chosen result opened' },
  escapeDetails: { title: 'Press Escape on the details' },
  detailsClosed: { title: 'Check the details closed' },
  addPictureCardWithUpload: { title: 'Add a picture card with an uploaded photo' },
  pictureOnDashboard: { title: 'Check the photo on the dashboard' },
  deleteMedia: { title: 'Delete a photo from My media' },
};
