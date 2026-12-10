import type { VerbContext } from '@sageox/attest';

import { createInAreas, dialogsSettled, searchAndPick } from './dashboards.js';
import { PHONE_SCREEN, drag, goto, observe, press, read, setViewport, target, type, until, waitFor } from './home.js';

// The Overview (the home panel at /home): rooms and summaries at a glance,
// favorites pinned to the top, and the welcome note shown after upgrading.
// This module is the "home" surface; the shared home.ts is sign-in plumbing.

const OVERVIEW = 'ha-panel-home';
const EDITOR = 'dialog-edit-home';

// Page-side: a tile's name and state, from slotted spans (tile cards) or the
// ha-tile-info properties (summary and area cards).
const TILE_INFO = `
  const tileInfo = (info) => {
    const slotted = (slot) => {
      const el = info.querySelector('[slot="' + slot + '"]');
      return el ? (el.innerText || el.textContent || '').trim() : '';
    };
    const lines = (info.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean);
    return {
      name: String(info.primary || slotted('primary') || lines[0] || '').trim(),
      state: String(info.secondary || slotted('secondary') || lines[1] || '').trim(),
    };
  };
`;

async function openOverview(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/home', 'Open the Overview');
  await waitFor(ctx, target('ha-card', { text: 'Lights', within: OVERVIEW }), 'Wait for the Overview', 20_000);
}

async function openOverviewEditor(ctx: VerbContext): Promise<void> {
  await openOverview(ctx);
  // The labeled <button> inside the pencil; its icon counts as part of it.
  await press(ctx, target('button[aria-label^="Edit overview"]'), 'Press Edit overview');
  await waitFor(ctx, target('ha-favorites-editor', { within: EDITOR }), 'Wait for the Overview editor');
}

/** Favorites on the Overview as drawn now: "<name> <state>" per tile. */
async function readFavorites(ctx: VerbContext): Promise<string[]> {
  const { favorites } = await read<{ favorites: string[] }>(
    ctx,
    `(ha) => {
      ${TILE_INFO}
      const panel = ha.deepAll('${OVERVIEW}')[0] || document;
      // The Favorites heading starts a section; its tiles are the favorites.
      const heading = ha.deepAll('hui-heading-card', panel).filter(ha.visible)
        .find((h) => ha.deepAll('h2', h).some((t) => (t.innerText || '').trim() === 'Favorites'));
      if (!heading) return { favorites: [] };
      let section = heading;
      while (section && section.tagName !== 'HUI-GRID-SECTION') section = section.parentNode || section.host;
      const favorites = ha.deepAll('hui-tile-card', section || panel).filter(ha.visible).map((tile) => {
        const info = ha.deepAll('ha-tile-info', tile)[0];
        const { name, state } = info ? tileInfo(info) : { name: '', state: '' };
        return state ? name + ' ' + state : name;
      });
      return { favorites };
    }`,
    'Read the favorites on the Overview',
  );
  return favorites;
}

function pinned(favorites: string[], entity: string): boolean {
  return favorites.some((f) => f === entity || f.startsWith(`${entity} `));
}

async function bannerShown(ctx: VerbContext): Promise<boolean> {
  const { shown } = await read<{ shown: boolean }>(
    ctx,
    `(ha) => ({ shown: ha.deepAll('ha-button', ha.deepAll('${OVERVIEW}')[0] || document).filter(ha.visible).some((b) => ha.text(b) === 'Learn more') })`,
    'Is the welcome note showing?',
  );
  return shown;
}

/** Card names drawn on the Overview now, by kind of card. */
async function overviewCards(ctx: VerbContext, kind: 'hui-area-card' | 'hui-home-summary-card'): Promise<string[]> {
  const { names } = await read<{ names: string[] }>(
    ctx,
    `(ha) => {
      ${TILE_INFO}
      const panel = ha.deepAll('${OVERVIEW}')[0] || document;
      return { names: ha.deepAll('${kind}', panel).filter(ha.visible).map((card) => {
        const info = ha.deepAll('ha-tile-info', card)[0];
        if (info) return tileInfo(info).name;
        return (ha.deepAll('ha-card', card)[0]?.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean)[0] || '';
      }) };
    }`,
    'Read the Overview',
  );
  return names;
}

function required(value: string | undefined, message: string): string {
  if (!value) throw new Error(message);
  return value;
}

// The Overview's page for devices in no room ("Devices" under the rooms).
const DEVICES_PAGE = '/home/other-devices';
export const DEVICE_DIALOG = 'dialog-device-registry-detail';

// Page-side: each device on the Devices page is a heading (its name, and an
// "Assign area" button for admins) above a card of its controls.
const DEVICE_HEADINGS = `
  const deviceHeadings = (ha) => {
    const panel = ha.deepAll('${OVERVIEW}')[0] || document;
    return ha.deepAll('hui-heading-card', panel).filter(ha.visible)
      .map((h) => ((ha.deepAll('ha-card', h)[0] || h).innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean)[0] || '');
  };
`;

async function onDevicesPage(ctx: VerbContext): Promise<boolean> {
  const { here } = await read<{ here: boolean }>(ctx, `() => ({ here: location.pathname === '${DEVICES_PAGE}' })`, 'Is the Devices page open?');
  return here;
}

/**
 * The device's registry entry as the frontend holds it. `by: 'shown'` finds it
 * by the name people see; `by: 'integration'` by the name its integration
 * gave it, which still finds it after someone renamed it.
 */
export async function deviceEntry(
  ctx: VerbContext,
  device: string,
  by: 'shown' | 'integration' = 'shown',
): Promise<{ id: string | null; area: string | null; customName: string | null }> {
  return read(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant').hass;
      const d = Object.values(hass.devices).find((x) => (${by === 'shown' ? '(x.name_by_user || x.name)' : 'x.name'}) === ${JSON.stringify(device)});
      return { id: d ? d.id : null, area: d ? d.area_id || null : null, customName: d ? d.name_by_user || null : null };
    }`,
    `Find the ${device} device`,
  );
}

/** Open the device's page in Settings and its settings dialog. */
export async function openDeviceSettings(ctx: VerbContext, device: string, id: string | null): Promise<void> {
  if (!id) throw new Error(`No device is called "${device}"`);
  await goto(ctx, `/config/devices/device/${id}`, `Open ${device} in Settings`);
  const edit = target('ha-icon-button#edit-settings-button', { within: 'ha-config-device-page' });
  await waitFor(ctx, edit, `Wait for ${device}`, 20_000);
  await press(ctx, edit, 'Open the device settings');
  await waitFor(ctx, target('ha-button', { text: 'Update', within: DEVICE_DIALOG }), `Wait for the settings of ${device}`);
}

/**
 * Give the device's heading a marker so its own "Assign area" button can be
 * targeted: every heading on the page has one, and CSS cannot pick a heading
 * by its text.
 */
async function markDeviceHeading(ctx: VerbContext, device: string): Promise<string> {
  const marker = Math.random().toString(16).slice(2, 8);
  const marked = await until<{ count: number }>(
    ctx,
    `(ha) => {
      const panel = ha.deepAll('${OVERVIEW}')[0] || document;
      const headings = ha.deepAll('hui-heading-card', panel).filter(ha.visible)
        .filter((h) => ha.deepAll('*', h).some((el) => ha.visible(el) && ha.text(el) === ${JSON.stringify(device)}));
      if (headings.length === 1) headings[0].setAttribute('data-attest-device', '${marker}');
      return { done: headings.length === 1, count: headings.length };
    }`,
    `Find the heading of ${device}`,
    10_000,
  );
  if (!marked.satisfied) throw new Error(`The Devices page shows ${marked.data?.count ?? 0} headings named "${device}", not one`);
  return `hui-heading-card[data-attest-device="${marker}"]`;
}

/**
 * Pick from the picker list that just opened. The popover is replaced once
 * while it opens, so wait until the option has stayed the same element for a
 * moment before pressing it.
 */
export async function pickOption(ctx: VerbContext, option: string): Promise<void> {
  const steady = await until(
    ctx,
    `(ha) => {
      const el = ha.deepAll('ha-list-item-option').filter(ha.visible).find((o) => ha.text(o) === ${JSON.stringify(option)});
      const seen = window.__attestOptionSeen;
      if (!el || !seen || seen.el !== el) { window.__attestOptionSeen = el ? { el, at: Date.now() } : null; return { done: false }; }
      return { done: Date.now() - seen.at >= 500 };
    }`,
    `Wait for ${option} in the list`,
    10_000,
  );
  if (!steady.satisfied) throw new Error(`"${option}" never showed in the picker`);
  await press(ctx, target('ha-list-item-option', { text: option }), `Choose ${option}`);
}

export async function dialogClosed(ctx: VerbContext): Promise<void> {
  const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${DEVICE_DIALOG}').flatMap((d) => ha.deepAll('ha-button', d)).some(ha.visible) })`, 'Wait for the device settings to close', 10_000);
  if (!closed.satisfied) throw new Error('The device settings stayed open after Update');
  await dialogsSettled(ctx);
}

/** From the device's page in Settings, clear its room. */
export async function clearRoom(ctx: VerbContext, device: string, id: string | null): Promise<void> {
  await openDeviceSettings(ctx, device, id);
  await press(ctx, target('button[aria-label="Clear"]', { within: DEVICE_DIALOG }), 'Clear the room');
  await press(ctx, target('ha-button', { text: 'Update', within: DEVICE_DIALOG }), 'Press Update');
  await dialogClosed(ctx);
  const cleared = await until(
    ctx,
    `() => { const hass = document.querySelector('home-assistant').hass; const d = hass.devices[${JSON.stringify(id)}]; return { done: !!d && !d.area_id }; }`,
    `Wait for ${device} to be in no room`,
    10_000,
  );
  if (!cleared.satisfied) throw new Error(`${device} kept its room after clearing it`);
}

/** From the device's page in Settings, put it in the room. */
export async function putDeviceInRoom(ctx: VerbContext, device: string, room: string): Promise<boolean> {
  const { id } = await deviceEntry(ctx, device);
  await openDeviceSettings(ctx, device, id);
  // With floors, each room in the list also names its floor; search narrows
  // a list that grows with every room.
  await searchAndPick(ctx, target('ha-combo-box-item', { within: `ha-area-picker` }), room, room, 'the room picker');
  await press(ctx, target('ha-button', { text: 'Update', within: DEVICE_DIALOG }), 'Press Update');
  await dialogClosed(ctx);
  const placed = await until(
    ctx,
    `() => { const hass = document.querySelector('home-assistant').hass; const d = hass.devices[${JSON.stringify(id)}]; const a = d && d.area_id ? hass.areas[d.area_id] : undefined; return { done: !!a && a.name === ${JSON.stringify(room)} }; }`,
    `Wait for ${device} to be in ${room}`,
    10_000,
  );
  return placed.satisfied;
}

/**
 * Give the media control card of `player` a marker: every card on the Media
 * players page has the same buttons, and CSS cannot pick a card by its name.
 */
async function markPlayerCard(ctx: VerbContext, player: string): Promise<string> {
  const marker = Math.random().toString(16).slice(2, 8);
  const marked = await until<{ count: number }>(
    ctx,
    `(ha) => {
      const cards = ha.deepAll('hui-media-control-card').filter(ha.visible)
        .filter((c) => ha.deepAll('*', c).some((el) => ha.visible(el) && ha.text(el) === ${JSON.stringify(player)}));
      if (cards.length === 1) cards[0].setAttribute('data-attest-player', '${marker}');
      return { done: cards.length === 1, count: cards.length };
    }`,
    `Find the ${player} card`,
    15_000,
  );
  if (!marked.satisfied) throw new Error(`The page shows ${marked.data?.count ?? 0} cards for "${player}", not one`);
  return `hui-media-control-card[data-attest-player="${marker}"]`;
}

async function playerState(ctx: VerbContext, player: string, wanted?: string): Promise<string | null> {
  const seen = await observe<{ state: string | null }>(
    ctx,
    '/api/states',
    `(states) => { const s = states.find((x) => x.entity_id.startsWith('media_player.') && x.attributes.friendly_name === ${JSON.stringify(player)}); return { done: ${wanted ? `!!s && s.state === ${JSON.stringify(wanted)}` : 'true'}, state: s ? s.state : null }; }`,
    wanted ? `Wait for ${player} to be ${wanted}` : `Read ${player}`,
  );
  return seen.data?.state ?? null;
}

const ORDER_DIALOG = 'dialog-areas-floors-order';

function roomNamed(ctx: VerbContext, given: string): string {
  const raw = ctx.state.get('rooms');
  const rooms = typeof raw === 'string' ? (JSON.parse(raw) as Record<string, string>) : {};
  const name = rooms[given];
  if (!name) throw new Error(`No room "${given}" was made in this scenario`);
  return name;
}

/**
 * Mark one row of the order dialog: the row named `name`, or with `null` the
 * first room of the "Other areas" group (rooms on no floor).
 */
async function markOrderRow(ctx: VerbContext, name: string | null): Promise<string> {
  const marker = Math.random().toString(16).slice(2, 8);
  const found = await until(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('${ORDER_DIALOG}')[0];
      if (!dialog) return { done: false };
      const headline = (row) => ((ha.deepAll('[slot="headline"]', row)[0] || row).innerText || '').trim();
      const rows = ${name === null ? "ha.deepAll('div.floor.unassigned ha-list-item-base', dialog).filter(ha.visible).slice(0, 1)" : `ha.deepAll('ha-list-item-base', dialog).filter(ha.visible).filter((r) => headline(r) === ${JSON.stringify(name)})`};
      if (rows.length === 1) rows[0].setAttribute('data-attest-order', '${marker}');
      return { done: rows.length === 1 };
    }`,
    `Find ${name ?? 'the first room on no floor'}`,
    10_000,
  );
  if (!found.satisfied) throw new Error(`The order dialog has no single row for ${name ?? 'the first room on no floor'}`);
  return `ha-list-item-base[data-attest-order="${marker}"]`;
}

// Page-side: the rooms on no floor as the Overview shows them, in reading
// order (rows top to bottom, then left to right).
const ROOMS_ON_NO_FLOOR = `(ha) => {
  ${TILE_INFO}
  const hass = document.querySelector('home-assistant').hass;
  const noFloor = new Set(Object.values(hass.areas).filter((a) => !a.floor_id).map((a) => a.name));
  const panel = ha.deepAll('${OVERVIEW}')[0] || document;
  const cards = ha.deepAll('hui-area-card', panel).filter(ha.visible).map((c) => {
    const i = ha.deepAll('ha-tile-info', c)[0];
    const name = i ? tileInfo(i).name : ((ha.deepAll('ha-card', c)[0] || c).innerText || '').split('\\n')[0].trim();
    const box = c.getBoundingClientRect();
    return { name, top: Math.round(box.top), left: Math.round(box.left) };
  }).filter((c) => noFloor.has(c.name));
  cards.sort((a, b) => a.top - b.top || a.left - b.left);
  return { order: cards.map((c) => c.name) };
}`;

export const verbs = {
  async openOverview(ctx: VerbContext): Promise<{ opened: boolean }> {
    await openOverview(ctx);
    return { opened: true };
  },

  async roomsShown(ctx: VerbContext, body?: { rooms?: string[] }): Promise<{ shown: string[]; missing: string[]; allShown: boolean }> {
    const rooms = (body?.rooms ?? []).filter(Boolean);
    if (rooms.length === 0) throw new Error('roomsShown needs the rooms');
    const shown = await overviewCards(ctx, 'hui-area-card');
    const missing = rooms.filter((r) => !shown.includes(r));
    return { shown, missing, allShown: missing.length === 0 };
  },

  async summariesShown(ctx: VerbContext, body?: { summaries?: string[] }): Promise<{ shown: string[]; missing: string[]; allShown: boolean }> {
    const summaries = (body?.summaries ?? []).filter(Boolean);
    if (summaries.length === 0) throw new Error('summariesShown needs the summaries');
    const shown = await overviewCards(ctx, 'hui-home-summary-card');
    const missing = summaries.filter((s) => !shown.includes(s));
    return { shown, missing, allShown: missing.length === 0 };
  },

  // On the Lights page a summary opens, each light's icon is its switch.
  async ensureLightOff(ctx: VerbContext, body?: { light?: string }): Promise<{ light: string; off: boolean }> {
    const light = body?.light;
    if (!light) throw new Error('ensureLightOff needs the light name');
    await goto(ctx, '/light', 'Open the Lights dashboard');
    const card = target('ha-card', { text: light });
    await waitFor(ctx, card, `Wait for ${light}`, 20_000);
    const { on } = await read<{ on: boolean }>(
      ctx,
      `(ha) => ({ on: ha.deepAll('ha-card.active').filter(ha.visible).some((c) => (c.innerText || '').split('\\n').map((s) => s.trim()).includes(${JSON.stringify(light)})) })`,
      `Is ${light} on?`,
    );
    if (on) {
      await press(ctx, target(`[aria-label="Toggle ${light}"]`), `Turn ${light} off`);
      await waitFor(ctx, target('ha-card', { text: light, textIncludes: `${light} Off` }), `Wait for ${light} to show Off`);
    }
    return { light, off: true };
  },

  // --- Favorites ----------------------------------------------------------

  // Favorites are stored once per Home Assistant, so a previous run's pin
  // would let the later checks pass without this run saving anything.
  async clearFavorites(ctx: VerbContext): Promise<{ removed: number; none: boolean }> {
    await openOverviewEditor(ctx);
    let removed = 0;
    for (let i = 0; i < 20; i += 1) {
      const { rows } = await read<{ rows: number }>(
        ctx,
        `(ha) => ({ rows: ha.deepAll('ha-favorite-entity-list-item', ha.deepAll('ha-favorites-editor')[0] || document).filter(ha.visible).length })`,
        'Count pinned favorites',
      );
      if (rows === 0) break;
      await press(ctx, target('button[aria-label="Delete"]', { within: 'div.favorite-row:first-child' }), 'Remove the first favorite');
      removed += 1;
    }
    await press(ctx, target(`ha-button[slot="${removed > 0 ? 'primaryAction' : 'secondaryAction'}"]`, { within: EDITOR }), removed > 0 ? 'Save the Overview' : 'Close the editor unchanged');
    // The Favorites section on the Overview also shows suggested devices, so
    // "none pinned" is read where pins are listed: a fresh editor.
    await openOverviewEditor(ctx);
    const { rows } = await read<{ rows: number }>(
      ctx,
      `(ha) => ({ rows: ha.deepAll('ha-favorite-entity-list-item', ha.deepAll('ha-favorites-editor')[0] || document).filter(ha.visible).length })`,
      'Count pinned favorites again',
    );
    await press(ctx, target('ha-button[slot="secondaryAction"]', { within: EDITOR }), 'Close the editor');
    return { removed, none: rows === 0 };
  },

  async pinFavorite(ctx: VerbContext, body?: { entity?: string }): Promise<{ entity: string; saved: boolean }> {
    const entity = body?.entity;
    if (!entity) throw new Error('pinFavorite needs the device name');
    await openOverviewEditor(ctx);
    await press(ctx, target('ha-button', { text: 'Add favorite', within: 'ha-favorites-editor' }), 'Press Add favorite');
    await waitFor(ctx, target('ha-list-item-option', { within: 'ha-picker-combo-box' }), 'Wait for the list of devices');
    await type(ctx, target('input', { within: 'ha-picker-combo-box' }), entity, `Search for ${entity}`);
    await press(ctx, target('ha-list-item-option', { text: entity }), `Pick ${entity}`);
    await waitFor(ctx, target('span[slot="heading"]', { text: entity, within: 'ha-favorites-editor' }), `Wait for ${entity} among the favorites`);
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: EDITOR }), 'Save the Overview');
    const saved = await until(ctx, `(ha) => ({ done: !ha.deepAll('${EDITOR}').some((d) => ha.deepAll('ha-favorites-editor', d).some(ha.visible)) })`, 'Wait for the editor to close', 10_000);
    return { entity, saved: saved.satisfied };
  },

  // `showsState`: the favorite's tile reads the state Home Assistant reports
  // for the device right now (devices are shared, so no state is assumed).
  async favoritesShown(ctx: VerbContext, body?: { entity?: string; current?: boolean; fresh?: boolean }): Promise<{ favorites: string[]; pinned: boolean; showsState: boolean; reported: string | null }> {
    const entity = body?.entity;
    if (!entity) throw new Error('favoritesShown needs the device name');
    if (body?.fresh) await openOverview(ctx);
    else await waitFor(ctx, target('ha-card', { text: 'Lights', within: OVERVIEW }), 'Wait for the Overview', 20_000);
    const drawn = await until<{ favorites: string[] }>(
      ctx,
      `(ha) => {
        ${TILE_INFO}
        const panel = ha.deepAll('${OVERVIEW}')[0] || document;
        const names = ha.deepAll('hui-tile-card', panel).filter(ha.visible).map((t) => { const i = ha.deepAll('ha-tile-info', t)[0]; return i ? tileInfo(i).name : ''; });
        return { done: names.includes(${JSON.stringify(entity)}), favorites: names };
      }`,
      `Wait for ${entity} on the Overview`,
      15_000,
    );
    const favorites = drawn.satisfied ? await readFavorites(ctx) : [];
    let reported: string | null = null;
    let showsState = true;
    if (body?.current) {
      // HA's state words, as the tile capitalises them ("closed" -> "Closed").
      const home = await observe<{ state: string | null }>(
        ctx,
        '/api/states',
        `(states) => { const s = states.find((x) => x.attributes.friendly_name === ${JSON.stringify(entity)}); return { done: true, state: s ? s.state : null }; }`,
        `Read ${entity} in Home Assistant`,
      );
      reported = home.data?.state ?? null;
      const word = reported ? reported.charAt(0).toUpperCase() + reported.slice(1).replace(/_/g, ' ') : '';
      showsState = !!reported && favorites.includes(`${entity} ${word}`);
    }
    return { favorites, pinned: pinned(favorites, entity), showsState, reported };
  },

  // Owners who used Home Assistant before 2026.2 see a "Welcome to the new
  // overview dashboard" note until they dismiss it. Dismissing it once wiped
  // every favorite (home-assistant/frontend#54822, fixed by PR #54825).
  async dismissWelcomeNote(ctx: VerbContext): Promise<{ shownBefore: boolean; goneAfter: boolean }> {
    await openOverview(ctx);
    const before = await bannerShown(ctx);
    if (before) {
      await press(ctx, target('ha-button', { text: 'Learn more', within: OVERVIEW }), 'Open the welcome note');
      await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-new-overview' }), 'OK, understood');
      // The dismissal is saved over the live connection; leaving the page
      // before the note goes would cancel it, as it would for a person.
      const gone = await until(ctx, `(ha) => ({ done: !ha.deepAll('ha-button', ha.deepAll('${OVERVIEW}')[0] || document).filter(ha.visible).some((b) => ha.text(b) === 'Learn more') })`, 'Wait for the note to go', 10_000);
      if (!gone.satisfied) throw new Error('The welcome note stayed after "OK, understood"');
    }
    await openOverview(ctx);
    return { shownBefore: before, goneAfter: !(await bannerShown(ctx)) };
  },

  // --- The order of the rooms --------------------------------------------------

  // A new room, tagged per run (the instance is shared); new rooms start at
  // the end of the order.
  async roomExists(ctx: VerbContext, body?: { room?: string }): Promise<{ room: string; created: boolean }> {
    const given = required(body?.room, 'roomExists needs the room');
    const name = `${given} ${Math.random().toString(16).slice(2, 6)}`;
    await createInAreas(ctx, 'area', name);
    const raw = ctx.state.get('rooms');
    ctx.state.set('rooms', JSON.stringify({ ...(typeof raw === 'string' ? JSON.parse(raw) : {}), [given]: name }));
    const made = await read<{ found: boolean }>(ctx, `() => ({ found: Object.values(document.querySelector('home-assistant').hass.areas).some((a) => a.name === ${JSON.stringify(name)}) })`, `Find ${name}`);
    return { room: name, created: made.found };
  },

  // Settings > Areas > Add > Reorder: drag the room by its grip onto the top
  // half of the first room on no floor, then Save.
  async moveRoomToTop(ctx: VerbContext, body?: { room?: string }): Promise<{ room: string; firstInDialog: boolean }> {
    const room = roomNamed(ctx, required(body?.room, 'moveRoomToTop needs the room'));
    await goto(ctx, '/config/areas/dashboard', 'Open Areas');
    // Reorder sits in the menu of each group's header; the rooms on no floor
    // are the group straight under the page (floors sit in their own list).
    await press(ctx, target('div.container > div.floor div.actions ha-icon-button[slot="trigger"]', { within: 'ha-config-areas-dashboard' }), 'Open the menu of the rooms on no floor', 20_000);
    await press(ctx, target('ha-dropdown-item', { text: 'Reorder' }), 'Choose Reorder');
    const mine = await markOrderRow(ctx, room);
    const first = await markOrderRow(ctx, null);
    await drag(ctx, target('ha-svg-icon.area-handle', { within: mine }), target(first), `Drag ${room} to the top`, { at: { x: 0.5, y: 0.2 } });
    const moved = await until(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${ORDER_DIALOG}')[0];
        const rows = dialog ? ha.deepAll('div.floor.unassigned ha-list-item-base', dialog).filter(ha.visible) : [];
        const first = rows[0] ? ((ha.deepAll('[slot="headline"]', rows[0])[0] || rows[0]).innerText || '').trim() : '';
        return { done: first === ${JSON.stringify(room)}, first };
      }`,
      `Wait for ${room} to sit first`,
      5_000,
    );
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: ORDER_DIALOG }), 'Save the order');
    await until(ctx, `(ha) => ({ done: !ha.deepAll('${ORDER_DIALOG}').flatMap((d) => ha.deepAll('ha-button', d)).some(ha.visible) })`, 'Wait for the order dialog to close', 10_000);
    await dialogsSettled(ctx);
    return { room, firstInDialog: moved.satisfied };
  },

  // A fresh Overview unless `fresh` is false (then the page as a reload left it).
  async roomFirst(ctx: VerbContext, body?: { room?: string; fresh?: boolean }): Promise<{ order: string[]; first: boolean }> {
    const room = roomNamed(ctx, required(body?.room, 'roomFirst needs the room'));
    if (body?.fresh !== false) await openOverview(ctx);
    const seen = await until<{ order: string[] }>(
      ctx,
      `(ha) => { const r = (${ROOMS_ON_NO_FLOOR})(ha); return { ...r, done: r.order[0] === ${JSON.stringify(room)} }; }`,
      `Look for ${room} first among the rooms`,
      15_000,
    );
    await waitFor(ctx, target('hui-area-card', { within: OVERVIEW }), 'The rooms on the Overview');
    return { order: seen.data?.order ?? [], first: seen.satisfied };
  },

  // The room's page in Settings > its menu > Delete, confirmed.
  async deleteRoom(ctx: VerbContext, body?: { room?: string }): Promise<{ room: string; deleted: boolean }> {
    const room = roomNamed(ctx, required(body?.room, 'deleteRoom needs the room'));
    const { id } = await read<{ id: string | null }>(ctx, `() => { const a = Object.values(document.querySelector('home-assistant').hass.areas).find((x) => x.name === ${JSON.stringify(room)}); return { id: a ? a.area_id : null }; }`, `Find ${room}`);
    if (!id) throw new Error(`No room is called "${room}"`);
    await goto(ctx, `/config/areas/area/${id}`, `Open ${room} in Settings`);
    await press(ctx, target('ha-dropdown[slot="toolbar-icon"] > ha-icon-button', { within: 'ha-config-area-page' }), 'Open the room menu', 15_000);
    await press(ctx, target('ha-dropdown-item[value="delete"]'), 'Choose Delete');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Confirm the deletion');
    const gone = await until(ctx, `() => ({ done: !Object.values(document.querySelector('home-assistant').hass.areas).some((a) => a.name === ${JSON.stringify(room)}) })`, `Wait for ${room} to be deleted`, 10_000);
    await dialogsSettled(ctx);
    return { room, deleted: gone.satisfied };
  },

  // --- The Overview on a phone ---------------------------------------------------

  async lightInRoom(ctx: VerbContext, body?: { light?: string; room?: string }): Promise<{ light: string; room: string; placed: boolean }> {
    const light = required(body?.light, 'lightInRoom needs the light');
    const room = required(body?.room, 'lightInRoom needs the room');
    const { area } = await deviceEntry(ctx, light);
    const placed = area ? (await read<{ name: string }>(ctx, `() => { const a = document.querySelector('home-assistant').hass.areas[${JSON.stringify(area)}]; return { name: a ? a.name : '' }; }`, `Read the room of ${light}`)).name === room : false;
    ctx.state.set(`roomLight:${room}`, light);
    return { light, room, placed: placed || (await putDeviceInRoom(ctx, light, room)) };
  },

  async phoneOverview(ctx: VerbContext): Promise<{ width: number; opened: boolean }> {
    const { width } = await setViewport(ctx, PHONE_SCREEN, `Show Home Assistant on a phone-sized screen (${PHONE_SCREEN.width} x ${PHONE_SCREEN.height})`);
    await openOverview(ctx);
    return { width, opened: true };
  },

  // Where each part of the Overview starts on the page: the favorites, the
  // summaries, the rooms. On a narrow screen Home Assistant puts the
  // favorites first, then the summaries, then the rooms (frontend PR #28665,
  // in 2026.1 from its first release); a wide screen moves the summaries
  // into a sidebar.
  async overviewLayout(ctx: VerbContext, body?: { summaries?: string[] }): Promise<{ summariesTop: number; favoritesTop: number; roomsTop: number; summariesShown: boolean; summariesAboveRooms: boolean; favoritesAboveSummaries: boolean }> {
    const wanted = (body?.summaries ?? []).filter(Boolean);
    const seen = await until<{ summaries: string[]; summariesTop: number; favoritesTop: number; roomsTop: number }>(
      ctx,
      `(ha) => {
        ${TILE_INFO}
        const panel = ha.deepAll('${OVERVIEW}')[0] || document;
        const top = (els) => els.length ? Math.round(Math.min(...els.map((e) => e.getBoundingClientRect().top + scrollY))) : -1;
        const summaries = ha.deepAll('hui-home-summary-card', panel).filter(ha.visible);
        const names = summaries.map((c) => { const i = ha.deepAll('ha-tile-info', c)[0]; return i ? tileInfo(i).name : ''; });
        // Favorites are the tiles of the section that holds neither
        // summaries nor rooms (on a phone it has no heading).
        const favorites = ha.deepAll('hui-grid-section', panel).filter(ha.visible)
          .filter((g) => !ha.deepAll('hui-home-summary-card, hui-area-card', g).length)
          .flatMap((g) => ha.deepAll('hui-tile-card', g)).filter(ha.visible);
        const rooms = ha.deepAll('hui-area-card', panel).filter(ha.visible);
        return { done: ${JSON.stringify(wanted)}.every((n) => names.includes(n)) && rooms.length > 0, summaries: names, summariesTop: top(summaries), favoritesTop: top(favorites), roomsTop: top(rooms) };
      }`,
      'Read where the parts of the Overview sit',
      15_000,
    );
    await waitFor(ctx, target('hui-home-summary-card', { within: OVERVIEW }), 'The Overview');
    const d = seen.data ?? { summaries: [], summariesTop: -1, favoritesTop: -1, roomsTop: -1 };
    const summariesShown = wanted.every((n) => d.summaries.includes(n));
    return {
      summariesTop: d.summariesTop,
      favoritesTop: d.favoritesTop,
      roomsTop: d.roomsTop,
      summariesShown,
      summariesAboveRooms: summariesShown && d.summariesTop >= 0 && d.roomsTop > d.summariesTop,
      // Favorites show only when something is pinned or suggested; when none
      // show, nothing comes before the summaries.
      favoritesAboveSummaries: d.summariesTop >= 0 && (d.favoritesTop < 0 || d.favoritesTop < d.summariesTop),
    };
  },

  // The Lights summary opens the Lights page, which groups the lights by
  // room under each room's heading.
  async roomFromLights(ctx: VerbContext, body?: { room?: string }): Promise<{ room: string; path: string }> {
    const room = required(body?.room, 'roomFromLights needs the room');
    await press(ctx, target('hui-home-summary-card', { text: 'Lights', within: OVERVIEW }), 'Open the Lights summary');
    const heading = target('hui-heading-card', { text: room });
    await waitFor(ctx, heading, `Wait for ${room} on the Lights page`, 15_000);
    await press(ctx, heading, `Choose ${room}`);
    const moved = await until<{ path: string }>(ctx, `() => ({ done: location.pathname !== '/light', path: location.pathname })`, `Wait for ${room} to open`, 10_000);
    return { room, path: moved.data?.path ?? '' };
  },

  // The light an earlier step put in the room must be among its tiles.
  async lightsOfRoomShown(ctx: VerbContext, body?: { room?: string }): Promise<{ room: string; tiles: string[]; shown: boolean }> {
    const room = required(body?.room, 'lightsOfRoomShown needs the room');
    const light = ctx.state.get(`roomLight:${room}`);
    if (typeof light !== 'string') throw new Error(`No light was put in the room "${room}" in this scenario`);
    const seen = await until<{ tiles: string[] }>(
      ctx,
      `(ha) => {
        ${TILE_INFO}
        const tiles = ha.deepAll('hui-tile-card').filter(ha.visible).map((t) => { const i = ha.deepAll('ha-tile-info', t)[0]; return i ? tileInfo(i).name : ''; });
        return { done: tiles.includes(${JSON.stringify(light)}), tiles };
      }`,
      `Look for ${light} in ${room}`,
      15_000,
    );
    await waitFor(ctx, target('hui-tile-card'), `${room}`);
    return { room, tiles: seen.data?.tiles ?? [], shown: seen.satisfied };
  },

  // --- A media player, from the Media players summary ------------------------

  // The player this scenario uses starts out playing; if an earlier run left
  // it paused, its Play button on the Media players page starts it again.
  async ensurePlaying(ctx: VerbContext, body?: { player?: string }): Promise<{ player: string; playing: boolean }> {
    const player = required(body?.player, 'ensurePlaying needs the media player');
    if ((await playerState(ctx, player)) !== 'playing') {
      await goto(ctx, '/home/media-players', 'Open the Media players page');
      const card = await markPlayerCard(ctx, player);
      await press(ctx, target('button[aria-label="Play"]', { within: card }), `Play ${player}`);
    }
    return { player, playing: (await playerState(ctx, player, 'playing')) === 'playing' };
  },

  // The Media players summary opens a page of the Overview itself (a
  // subview), so it is waited for by its cards, not by leaving /home.
  async openMediaPlayers(ctx: VerbContext): Promise<{ opened: boolean }> {
    await openOverview(ctx);
    await press(ctx, target('ha-card', { text: 'Media players', within: OVERVIEW }), 'Open the Media players summary');
    const opened = await until(
      ctx,
      `(ha) => ({ done: location.pathname === '/home/media-players' && ha.deepAll('hui-media-control-card').some(ha.visible) })`,
      'Wait for the Media players page',
      15_000,
    );
    return { opened: opened.satisfied };
  },

  async pausePlayer(ctx: VerbContext, body?: { player?: string }): Promise<{ player: string; pressed: boolean }> {
    const player = required(body?.player, 'pausePlayer needs the media player');
    const card = await markPlayerCard(ctx, player);
    await press(ctx, target('button[aria-label="Pause"]', { within: card }), `Pause ${player}`);
    return { player, pressed: true };
  },

  // --- Devices that are in no room ------------------------------------------

  async deviceInNoRoom(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; noRoom: boolean }> {
    const device = required(body?.device, 'deviceInNoRoom needs the device');
    const entry = await deviceEntry(ctx, device);
    if (entry.area) await clearRoom(ctx, device, entry.id);
    return { device, noRoom: (await deviceEntry(ctx, device)).area === null };
  },

  async openDevicesPage(ctx: VerbContext): Promise<{ opened: boolean }> {
    await openOverview(ctx);
    // The Overview lists the rooms, then a "Devices" tile for the rest.
    await press(ctx, target('hui-tile-card', { text: 'Devices', within: OVERVIEW }), 'Open Devices');
    await waitFor(ctx, target('hui-heading-card', { within: OVERVIEW }), 'Wait for the devices without a room', 15_000);
    return { opened: await onDevicesPage(ctx) };
  },

  // Read in place on the Devices page (it follows changes live); from
  // anywhere else, open it first.
  async amongDevicesWithoutRoom(ctx: VerbContext, body?: { device?: string; expect?: boolean }): Promise<{ device: string; listed: boolean }> {
    const device = required(body?.device, 'amongDevicesWithoutRoom needs the device');
    const wanted = body?.expect !== false;
    if (!(await onDevicesPage(ctx))) {
      await goto(ctx, DEVICES_PAGE, 'Open the Devices page of the Overview');
      await waitFor(ctx, target('hui-heading-card', { within: OVERVIEW }), 'Wait for the devices without a room', 15_000);
    }
    const seen = await until<{ listed: boolean }>(
      ctx,
      `(ha) => {
        ${DEVICE_HEADINGS}
        const listed = deviceHeadings(ha).includes(${JSON.stringify(device)});
        return { done: listed === ${wanted}, listed };
      }`,
      `Look for ${device} among the devices without a room`,
      wanted ? 10_000 : 5_000,
    );
    await waitFor(ctx, target('hui-heading-card', { within: OVERVIEW }), 'The devices without a room');
    return { device, listed: seen.data?.listed === true };
  },

  // The device's heading on the Devices page carries an "Assign area" button.
  async assignRoom(ctx: VerbContext, body?: { device?: string; room?: string }): Promise<{ device: string; room: string; assigned: boolean }> {
    const device = required(body?.device, 'assignRoom needs the device');
    const room = required(body?.room, 'assignRoom needs the room');
    const heading = await markDeviceHeading(ctx, device);
    await press(ctx, target('button[aria-label="Assign area"]', { within: heading }), `Assign a room to ${device}`);
    const areaField = target('ha-combo-box-item', { textIncludes: 'Area', within: DEVICE_DIALOG });
    await waitFor(ctx, areaField, `Wait for the settings of ${device}`);
    await press(ctx, areaField, 'Open the room picker');
    await pickOption(ctx, room);
    await press(ctx, target('ha-button', { text: 'Update', within: DEVICE_DIALOG }), 'Press Update');
    await dialogClosed(ctx);
    const placed = await until(
      ctx,
      `() => { const hass = document.querySelector('home-assistant').hass; const d = Object.values(hass.devices).find((x) => (x.name_by_user || x.name) === ${JSON.stringify(device)}); const a = d && d.area_id ? hass.areas[d.area_id] : undefined; return { done: !!a && a.name === ${JSON.stringify(room)} }; }`,
      `Wait for ${device} to be in ${room}`,
      10_000,
    );
    return { device, room, assigned: placed.satisfied };
  },

  // The room's own page on the Overview, reached from its card.
  async deviceInRoomOnOverview(ctx: VerbContext, body?: { device?: string; room?: string }): Promise<{ device: string; room: string; shown: boolean }> {
    const device = required(body?.device, 'deviceInRoomOnOverview needs the device');
    const room = required(body?.room, 'deviceInRoomOnOverview needs the room');
    await openOverview(ctx);
    await press(ctx, target('hui-area-card', { text: room, within: OVERVIEW }), `Open ${room}`);
    const seen = await until<{ path: string; tiles: string[] }>(
      ctx,
      `(ha) => {
        ${TILE_INFO}
        const panel = ha.deepAll('${OVERVIEW}')[0] || document;
        const tiles = ha.deepAll('hui-tile-card', panel).filter(ha.visible).map((t) => { const info = ha.deepAll('ha-tile-info', t)[0]; return info ? tileInfo(info).name : ''; });
        return { done: location.pathname.startsWith('/home/areas-') && tiles.includes(${JSON.stringify(device)}), path: location.pathname, tiles };
      }`,
      `Look for ${device} in ${room}`,
      15_000,
    );
    await waitFor(ctx, target('hui-tile-card', { within: OVERVIEW }), `${room} on the Overview`);
    return { device, room, shown: seen.satisfied };
  },

  // From the device's own page in Settings: clear its room.
  async takeOutOfRoom(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; noRoom: boolean }> {
    const device = required(body?.device, 'takeOutOfRoom needs the device');
    const entry = await deviceEntry(ctx, device);
    if (!entry.id) throw new Error(`No device is called "${device}"`);
    if (entry.area) await clearRoom(ctx, device, entry.id);
    return { device, noRoom: (await deviceEntry(ctx, device)).area === null };
  },
};

export const verbsMeta = {
  openOverview: { title: 'Open the Overview' },
  roomsShown: { title: 'Read the rooms on the Overview' },
  summariesShown: { title: 'Read the summaries on the Overview' },
  ensureLightOff: { title: 'Make sure the light is off' },
  clearFavorites: { title: 'Clear the Overview favorites' },
  pinFavorite: { title: 'Pin a favorite to the Overview' },
  favoritesShown: { title: 'Read the Overview favorites' },
  dismissWelcomeNote: { title: 'Dismiss the welcome note' },
  roomExists: { title: 'Make a room' },
  moveRoomToTop: { title: 'Move a room to the top of the order' },
  roomFirst: { title: 'Read the order of the rooms on the Overview' },
  deleteRoom: { title: 'Delete a room' },
  lightInRoom: { title: 'Make sure the light is in the room' },
  phoneOverview: { title: 'Open the Overview on a phone-sized screen' },
  overviewLayout: { title: 'Read where the parts of the Overview sit' },
  roomFromLights: { title: 'Choose a room from the Lights summary' },
  lightsOfRoomShown: { title: "Read the room's lights" },
  ensurePlaying: { title: 'Make sure the media player is playing' },
  pausePlayer: { title: 'Pause a media player on the Media players page' },
  openMediaPlayers: { title: 'Open the Media players summary' },
  deviceInNoRoom: { title: 'Make sure the device is in no room' },
  openDevicesPage: { title: 'Open the Devices page of the Overview' },
  amongDevicesWithoutRoom: { title: 'Look for the device among those without a room' },
  assignRoom: { title: 'Put the device in a room from the Devices page' },
  deviceInRoomOnOverview: { title: "Look for the device on the room's page" },
  takeOutOfRoom: { title: 'Take the device out of its room' },
};
