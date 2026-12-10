import { randomBytes } from 'node:crypto';

import type { JsonObject, VerbContext } from '@sageox/attest';

import type { HaTarget, HaUiAction } from '../../../executors/ha-ui.js';

import { goto, paste, press, read, target, type, until, waitFor, waitForPath } from './home.js';

// What a household looks at every day: the Overview (home panel) and the
// summary dashboards it links to (Lights, Climate, Security, Maintenance),
// dashboards people build themselves (Settings > Dashboards, the card picker),
// the shopping list (To-do) and the Calendar.
//
// Targeting rule used throughout: the ha-ui executor presses a control only
// when exactly one visible match exists, and `within` searches inside every
// deep match of a CSS selector. So per-entity controls are reached through
// something unique to that entity (an aria-label that names it, its card's
// text, or its more-info dialog), never by position in a list.

const OVERVIEW = 'ha-panel-home';
const MORE_INFO = 'ha-more-info-dialog';

/** A short random tag: the `ready` instance outlives one scenario. */
function tag(): string {
  return randomBytes(2).toString('hex');
}

function remembered(ctx: VerbContext, key: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`Nothing recorded under "${key}": an earlier step in this scenario must create it first`);
  return value;
}

// Page-side helper source shared by the read projections below. A tile's
// name and state live either in slotted spans (tile cards) or in the
// ha-tile-info `primary`/`secondary` properties (Overview summary cards), so
// both are read.
const TILE_INFO = `
  const tileInfo = (info) => {
    const slotted = (slot) => {
      const el = info.querySelector('[slot="' + slot + '"]');
      return el ? (el.innerText || el.textContent || '').trim() : '';
    };
    const own = (cls) => {
      const el = info.shadowRoot && info.shadowRoot.querySelector('.' + cls);
      return el ? (el.innerText || el.textContent || '').trim() : '';
    };
    const lines = (info.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean);
    const name = String(info.primary || slotted('primary') || own('primary') || lines[0] || '').trim();
    const state = String(info.secondary || slotted('secondary') || own('secondary') || lines[1] || '').trim();
    return { name, state };
  };
`;

/** Read the visible tile named `name` on the current screen. */
async function readTile(ctx: VerbContext, name: string, label: string): Promise<{ found: boolean; state: string; active: boolean; color: string }> {
  return read(
    ctx,
    `(ha) => {
      ${TILE_INFO}
      const infos = ha.deepAll('ha-tile-info').filter(ha.visible);
      for (const info of infos) {
        const { name, state } = tileInfo(info);
        if (name !== ${JSON.stringify(name)}) continue;
        let card = info;
        while (card && card.tagName !== 'HA-CARD') card = card.parentNode || card.host;
        const style = card ? card.getAttribute('style') || '' : '';
        const color = (style.match(/--tile-color:\\s*([^;]+)/) || [])[1] || '';
        return { found: true, state, active: !!card && card.classList.contains('active'), color: color.trim() };
      }
      return { found: false, state: '', active: false, color: '' };
    }`,
    label,
  );
}

/** The target temperature a thermostat's tile card shows (its +/- control). */
async function tileTarget(ctx: VerbContext, name: string): Promise<number | null> {
  const { value } = await read<{ value: number | null }>(
    ctx,
    `(ha) => {
      ${TILE_INFO}
      for (const tile of ha.deepAll('hui-tile-card').filter(ha.visible)) {
        const info = ha.deepAll('ha-tile-info', tile)[0];
        if (!info || tileInfo(info).name !== ${JSON.stringify(name)}) continue;
        const spin = ha.deepAll('[role="spinbutton"]', tile)[0];
        const now = spin ? Number(spin.getAttribute('aria-valuenow')) : NaN;
        return { value: Number.isFinite(now) ? now : null };
      }
      return { value: null };
    }`,
    `Read the ${name} target temperature`,
  );
  return value;
}

/** A tile card on screen, by the name it shows; its state is its second line. */
function tileCard(name: string, stateText?: string) {
  return target('ha-card', { text: name, ...(stateText ? { textIncludes: `${name} ${stateText}` } : {}) });
}

/**
 * A lock's own tile. On Security the Activity card is an `ha-card` too, and once
 * the lock has had any event its name and state are lines in that card, so an
 * unscoped `tileCard(lock)` matches two cards and a press on it is ambiguous.
 */
function lockTile(name: string, stateText?: string) {
  return target('ha-card', { text: name, within: 'hui-tile-card', ...(stateText ? { textIncludes: `${name} ${stateText}` } : {}) });
}

export const verbs = {
  // --- The Overview and its summaries -------------------------------------

  async summarySays(ctx: VerbContext, body?: { summary?: string; expected?: string }): Promise<{ summary: string; says: string; matches: boolean }> {
    const summary = body?.summary;
    if (!summary || body?.expected === undefined) throw new Error('summarySays needs the summary and what it should say');
    await goto(ctx, '/home', 'Open the Overview');
    await waitFor(ctx, target('span[part="primary"]', { text: summary, within: OVERVIEW }), `Wait for the ${summary} summary`, 20_000);
    const { state } = await readTile(ctx, summary, `Read what the ${summary} summary says`);
    return { summary, says: state, matches: state === body.expected };
  },

  // --- Lights -------------------------------------------------------------

  async ensureLightOn(ctx: VerbContext, body?: { light?: string }): Promise<{ light: string; on: boolean }> {
    const light = body?.light;
    if (!light) throw new Error('ensureLightOn needs the light name');
    await goto(ctx, '/light', 'Open the Lights dashboard');
    await waitFor(ctx, tileCard(light), `Wait for ${light}`, 20_000);
    const before = await readTile(ctx, light, `Read ${light}`);
    if (!before.active) {
      await press(ctx, target(`[aria-label="Toggle ${light}"]`), `Turn ${light} on`);
      await waitFor(ctx, target('ha-card.active', { text: light }), `Wait for ${light} to be on`);
    }
    return { light, on: true };
  },

  async switchOff(ctx: VerbContext, body?: { light?: string }): Promise<{ light: string; off: boolean }> {
    const light = body?.light;
    if (!light) throw new Error('switchOff needs the light name');
    await waitFor(ctx, tileCard(light), `Wait for ${light}`, 20_000);
    await press(ctx, target(`[aria-label="Toggle ${light}"]`), `Switch ${light} off`);
    await waitFor(ctx, tileCard(light, 'Off'), `Wait for ${light} to show Off`);
    return { light, off: true };
  },

  // A fresh page load reads Home Assistant's state, not this tab's memory.
  async lightAfterReload(ctx: VerbContext, body?: { light?: string }): Promise<{ light: string; state: string }> {
    const light = body?.light;
    if (!light) throw new Error('lightAfterReload needs the light name');
    await goto(ctx, '/light', 'Reload the Lights dashboard');
    await waitFor(ctx, tileCard(light), `Wait for ${light}`, 20_000);
    const { state } = await readTile(ctx, light, `Read ${light}`);
    return { light, state };
  },

  // --- Activity (logbook) ---------------------------------------------------

  async latestActivity(ctx: VerbContext, body?: { subject?: string; person?: string }): Promise<{ subject: string; found: boolean; state: string; byPerson: string; byThatPerson: boolean }> {
    const subject = body?.subject;
    const person = body?.person;
    if (!subject || !person) throw new Error('latestActivity needs the subject and the person');
    await goto(ctx, '/logbook', 'Open Activity');
    await waitFor(ctx, target('div.entry', { textIncludes: `${subject}→` }), `Wait for ${subject} in Activity`, 20_000);
    const found = await read<{ subject: string; found: boolean; state: string; byPerson: string }>(
      ctx,
      `(ha) => {
        const subject = ${JSON.stringify(subject)};
        // Newest first: the timeline lists today's entries top-down.
        const entry = ha.deepAll('div.entry').filter(ha.visible)
          .map((e) => (e.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean))
          .find((lines) => lines.some((line) => line.startsWith(subject + '→')));
        if (!entry) return { subject, found: false, state: '', byPerson: '' };
        const head = entry.find((line) => line.startsWith(subject + '→')) || '';
        const by = entry.find((line) => line.startsWith('By ')) || '';
        return { subject, found: true, state: head.slice(subject.length + 1).trim(), byPerson: by.slice(3).trim() };
      }`,
      `Read the newest ${subject} entry`,
    );
    return { ...found, byThatPerson: found.byPerson === person };
  },

  // --- Security -----------------------------------------------------------

  async ensureUnlocked(ctx: VerbContext, body?: { lock?: string }): Promise<{ lock: string; unlocked: boolean }> {
    const lock = body?.lock;
    if (!lock) throw new Error('ensureUnlocked needs the lock name');
    await goto(ctx, '/security', 'Open the Security dashboard');
    await waitFor(ctx, lockTile(lock), `Wait for ${lock}`, 20_000);
    const before = await readTile(ctx, lock, `Read ${lock}`);
    if (before.state !== 'Unlocked') {
      await flipLock(ctx, lock, 'Unlock');
      await waitFor(ctx, lockTile(lock, 'Unlocked'), `Wait for ${lock} to show Unlocked`);
    }
    return { lock, unlocked: true };
  },

  async lock(ctx: VerbContext, body?: { lock?: string }): Promise<{ lock: string; state: string }> {
    const lock = body?.lock;
    if (!lock) throw new Error('lock needs the lock name');
    await waitFor(ctx, lockTile(lock), `Wait for ${lock}`, 20_000);
    await flipLock(ctx, lock, 'Lock');
    // The demo lock passes through "Locking" first; wait for the end state.
    await waitFor(ctx, lockTile(lock, 'Locked'), `Wait for ${lock} to show Locked`);
    const { state } = await readTile(ctx, lock, `Read ${lock}`);
    return { lock, state };
  },

  async securityAfterReload(ctx: VerbContext, body?: { lock?: string }): Promise<{ lock: string; state: string; activity: string[]; newestIsLocked: boolean }> {
    const lock = body?.lock;
    if (!lock) throw new Error('securityAfterReload needs the lock name');
    await goto(ctx, '/security', 'Reload the Security dashboard');
    await waitFor(ctx, tileCard(lock), `Wait for ${lock}`, 20_000);
    // The Security dashboard's own Activity card (2026.5) lists door events.
    await waitFor(ctx, target('div.entry', { text: lock, within: 'hui-logbook-card' }), `Wait for ${lock} in the Security activity`, 20_000);
    const { state } = await readTile(ctx, lock, `Read ${lock}`);
    const { activity } = await read<{ activity: string[] }>(
      ctx,
      `(ha) => {
        const card = ha.deepAll('hui-logbook-card').find(ha.visible);
        const entries = card ? ha.deepAll('div.entry', card).filter(ha.visible) : [];
        const newest = entries
          .map((e) => (e.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean))
          .find((lines) => lines[0] === ${JSON.stringify(lock)});
        return { activity: newest || [] };
      }`,
      `Read the newest ${lock} activity`,
    );
    return { lock, state, activity, newestIsLocked: activity[1] === 'Locked' };
  },

  // --- Climate --------------------------------------------------------------

  // Turns a thermostat up one step in its details dialog. The dialog sends the
  // new target to Home Assistant after a short debounce, so the step waits for
  // the thermostat's own card on the page behind to show the new target: that
  // card only changes when Home Assistant reports the new state.
  async raiseTarget(ctx: VerbContext, body?: { climate?: string }): Promise<{ climate: string; before: number | null; after: number; raised: boolean }> {
    const climate = body?.climate;
    if (!climate) throw new Error('raiseTarget needs the thermostat name');
    await waitFor(ctx, tileCard(climate), `Wait for ${climate}`, 20_000);
    const before = await tileTarget(ctx, climate);
    await press(ctx, tileCard(climate), `Open ${climate}`);
    await waitFor(ctx, target('button[aria-label="Increase temperature"]', { within: MORE_INFO }), `Wait for the ${climate} controls`);
    // The plus button: the right-hand of the two round buttons under the dial.
    await press(ctx, target('div.buttons > ha-outlined-icon-button:last-child', { within: 'ha-state-control-climate-temperature' }), `Turn ${climate} up`);
    const { after } = await read<{ after: number | null }>(
      ctx,
      `(ha) => {
        const big = ha.deepAll('ha-big-number', ha.deepAll('${MORE_INFO}')[0] || document).find(ha.visible);
        return { after: big && typeof big.value === 'number' ? big.value : null };
      }`,
      'Read the new target in the dialog',
    );
    if (after === null) throw new Error(`Turn ${climate} up: the dialog shows no target temperature`);
    const reported = await until(
      ctx,
      `(ha) => {
        ${TILE_INFO}
        const tile = ha.deepAll('hui-tile-card').filter(ha.visible).find((t) => {
          const info = ha.deepAll('ha-tile-info', t)[0];
          return info && tileInfo(info).name === ${JSON.stringify(climate)};
        });
        const spin = tile && ha.deepAll('[role="spinbutton"]', tile)[0];
        const now = spin ? Number(spin.getAttribute('aria-valuenow')) : NaN;
        return { done: now === ${after}, now };
      }`,
      `Wait for Home Assistant to report ${after}`,
      15_000,
    );
    if (!reported.satisfied) throw new Error(`Turn ${climate} up: Home Assistant never reported ${after} (card shows ${String(reported.data?.now)})`);
    await press(ctx, target('button[aria-label="Close"]', { within: MORE_INFO }), 'Close the details');
    ctx.state.set('climateTarget', String(after));
    return { climate, before, after, raised: before !== null && after > before };
  },

  async climateAfterReload(ctx: VerbContext, body?: { climate?: string }): Promise<{ climate: string; target: number | null; held: boolean }> {
    const climate = body?.climate;
    if (!climate) throw new Error('climateAfterReload needs the thermostat name');
    await goto(ctx, '/climate', 'Reload the Climate dashboard');
    await waitFor(ctx, tileCard(climate), `Wait for ${climate}`, 20_000);
    const now = await tileTarget(ctx, climate);
    return { climate, target: now, held: now !== null && String(now) === remembered(ctx, 'climateTarget') };
  },

  // --- Maintenance --------------------------------------------------------

  async batteries(ctx: VerbContext, body?: { low?: string; healthy?: string }): Promise<{ low: string[]; healthy: string[]; lowFlagged: boolean; healthyNotFlagged: boolean }> {
    if (!body?.low || !body.healthy) throw new Error('batteries needs the low and the healthy battery as "<name> <level>"');
    await waitFor(ctx, target('ha-tile-info', { within: 'hui-sections-view' }), 'Wait for the battery list', 20_000);
    const { batteries } = await read<{ batteries: { name: string; level: string; color: string }[] }>(
      ctx,
      `(ha) => {
        ${TILE_INFO}
        const batteries = ha.deepAll('hui-tile-card').filter(ha.visible).map((tile) => {
          const card = tile.shadowRoot && tile.shadowRoot.querySelector('ha-card');
          const info = card && ha.deepAll('ha-tile-info', card)[0];
          if (!info) return null;
          const { name, state } = tileInfo(info);
          const style = card.getAttribute('style') || '';
          const color = ((style.match(/--tile-color:\\s*([^;]+)/) || [])[1] || '').trim();
          return { name, level: state, color };
        }).filter(Boolean);
        return { batteries };
      }`,
      'Read every battery and how it is colored',
    );
    // HA colors a battery tile with its battery-low/medium/high state color;
    // the low one is the red tile a person spots first.
    const low = batteries.filter((b) => /battery-low/.test(b.color)).map((b) => `${b.name} ${b.level}`);
    const healthy = batteries.filter((b) => !/battery-low/.test(b.color)).map((b) => `${b.name} ${b.level}`);
    return { low, healthy, lowFlagged: low.includes(body.low), healthyNotFlagged: healthy.includes(body.healthy) };
  },

  // --- Dashboards people build --------------------------------------------

  async createDashboard(ctx: VerbContext, body?: { title?: string }): Promise<{ title: string; path: string; created: boolean; inSidebar: boolean }> {
    if (!body?.title) throw new Error('createDashboard needs the dashboard title');
    const { title, path } = await addDashboard(ctx, body.title, 'New dashboard from scratch');
    // Open it the way a person would: from the sidebar.
    await press(ctx, target('ha-list-item-button', { text: title, within: 'ha-sidebar' }), `Open ${title}`);
    await waitFor(ctx, target('button[aria-label^="Edit dashboard"]'), 'Wait for the new dashboard', 15_000);
    return { title, path, created: true, inSidebar: true };
  },

  // 2026.6: the card picker opens on the home's entities; picking one shows
  // live previews of cards that fit it.
  async addEntityCard(ctx: VerbContext, body?: { entity?: string; card?: string }): Promise<{ entity: string; card: string; added: boolean }> {
    const entity = body?.entity;
    const card = body?.card;
    if (!entity || !card) throw new Error('addEntityCard needs the entity and the suggested card name');
    await startAddingACard(ctx);
    await type(ctx, target('input', { within: 'hui-suggestion-entity-tree' }), entity, `Search for ${entity}`);
    await press(ctx, target('ha-list-item-button', { text: entity, within: 'hui-suggestion-entity-tree' }), `Pick ${entity}`);
    // The suggestion's own button (an overlay covers the live preview, so
    // choosing it never operates the device in the preview).
    const suggestion = target(`div.card[aria-label="${card}"]`, { within: 'hui-suggestion-picker' });
    await waitFor(ctx, suggestion, `Wait for the ${card} suggestion`);
    await press(ctx, suggestion, `Choose ${card}`);
    await finishEditing(ctx);
    return { entity, card, added: true };
  },

  async addShortcut(ctx: VerbContext, body?: { destination?: string }): Promise<{ destination: string; previewTitle: string; added: boolean }> {
    const destination = body?.destination;
    if (!destination) throw new Error('addShortcut needs where it goes');
    await startAddingACard(ctx);
    await chooseCardType(ctx, 'Shortcut');
    await press(ctx, target('button.trigger', { within: 'ha-navigation-picker' }), 'Open the destination picker', 15_000);
    await pickerReady(ctx);
    await type(ctx, target('input', { within: 'ha-picker-combo-box' }), destination, `Search for ${destination}`);
    await press(ctx, target('ha-list-item-option', { text: destination }), `Pick ${destination}`);
    // The preview names itself after the destination, with no label typed.
    await waitFor(ctx, target('ha-tile-info', { text: destination, within: 'hui-dialog-edit-card' }), 'Wait for the preview to pick up the title');
    const { previewTitle } = await read<{ previewTitle: string }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('hui-dialog-edit-card')[0];
        const preview = dialog && ha.deepAll('hui-shortcut-card', dialog).find(ha.visible);
        const info = preview && ha.deepAll('ha-tile-info', preview)[0];
        return { previewTitle: info ? (info.innerText || '').split('\\n')[0].trim() : '' };
      }`,
      'Read the preview title',
    );
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'hui-dialog-edit-card' }), 'Save the card');
    await finishEditing(ctx);
    return { destination, previewTitle, added: true };
  },

  async dashboardAfterReload(ctx: VerbContext, body?: { shownAs?: string }): Promise<{ title: string; cards: JsonObject[]; hasCard: boolean; hasIcon: boolean }> {
    if (!body?.shownAs) throw new Error('dashboardAfterReload needs the name the card shows');
    const title = remembered(ctx, 'dashboardTitle');
    await goto(ctx, remembered(ctx, 'dashboardPath'), `Reload ${title}`);
    await waitFor(ctx, target('ha-tile-info', { within: 'hui-sections-view' }), 'Wait for its cards', 20_000);
    const { cards } = await read<{ cards: { kind: string; name: string; state: string; icon: string }[] }>(
      ctx,
      `(ha) => {
        ${TILE_INFO}
        const cards = ha.deepAll('hui-tile-card, hui-shortcut-card', ha.deepAll('hui-sections-view')[0] || document).filter(ha.visible).map((host) => {
          const info = ha.deepAll('ha-tile-info', host)[0];
          const shownIcon = ha.deepAll('ha-state-icon, ha-icon, ha-svg-icon', host).find(ha.visible);
          const icon = shownIcon ? (shownIcon.icon || shownIcon.getAttribute('icon') || 'shown') : '';
          const { name, state } = info ? tileInfo(info) : { name: '', state: '' };
          return { kind: host.tagName.toLowerCase().replace(/^hui-|-card$/g, ''), name, state, icon };
        });
        return { cards };
      }`,
      'List the cards on the dashboard',
    );
    const match = cards.find((c) => c.name === body.shownAs);
    return { title, cards: cards as unknown as JsonObject[], hasCard: !!match, hasIcon: !!match && match.icon !== '' };
  },

  // The tile's own on/off switch (the toggle card feature). Which way it goes
  // depends on the state it starts in, so the step reports both.
  async flipFromCard(ctx: VerbContext, body?: { entity?: string }): Promise<{ entity: string; before: string; after: string; changed: boolean }> {
    const entity = body?.entity;
    if (!entity) throw new Error('flipFromCard needs the entity name');
    const { before } = await readSwitch(ctx, entity);
    await press(ctx, target('ha-control-switch', { within: 'hui-toggle-card-feature' }), `Flip ${entity} with its switch`);
    const expected = before === 'Off' ? 'on' : 'off';
    if (expected === 'off') await waitFor(ctx, tileCard(entity, 'Off'), `Wait for ${entity} to show Off`);
    else await waitFor(ctx, target('ha-card.active', { text: entity }), `Wait for ${entity} to show on`);
    const { state } = await readTile(ctx, entity, `Read ${entity}`);
    ctx.state.set('flippedTo', state === 'Off' ? 'Off' : 'On');
    const was = before === 'Off' ? 'Off' : 'On';
    const now = state === 'Off' ? 'Off' : 'On';
    return { entity, before: was, after: now, changed: was !== now };
  },

  async cardStateAfterReload(ctx: VerbContext, body?: { entity?: string }): Promise<{ entity: string; state: string; expected: string; held: boolean }> {
    const entity = body?.entity;
    if (!entity) throw new Error('cardStateAfterReload needs the entity name');
    await goto(ctx, remembered(ctx, 'dashboardPath'), 'Reload the dashboard');
    await waitFor(ctx, tileCard(entity), `Wait for ${entity}`, 20_000);
    const { state } = await readTile(ctx, entity, `Read ${entity}`);
    const now = state === 'Off' ? 'Off' : 'On';
    const expected = remembered(ctx, 'flippedTo');
    return { entity, state: now, expected, held: now === expected };
  },

  async tapShortcut(ctx: VerbContext, body?: { destination?: string }): Promise<{ destination: string; tapped: boolean }> {
    const destination = body?.destination;
    if (!destination) throw new Error('tapShortcut needs the destination');
    // The card, not its label: a full-size tap layer sits over the label.
    await press(ctx, target('ha-card', { text: destination, within: 'hui-shortcut-card' }), `Tap the ${destination} shortcut`);
    return { destination, tapped: true };
  },

  async onPage(ctx: VerbContext, body?: { page?: string }): Promise<{ page: string; arrived: boolean; title: string; titled: boolean }> {
    const page = body?.page;
    if (!page) throw new Error('onPage needs the page name');
    const arrived = await waitForPath(ctx, `/${page.toLowerCase()}(/.*)?(\\?.*)?$`, `Wait for ${page} to open`, 15_000);
    const { title } = await read<{ title: string }>(ctx, '() => ({ title: document.title.split(" – ")[0].trim() })', 'Read the page title');
    await waitFor(ctx, target('body'), `${page} is open`);
    return { page, arrived, title, titled: title === page };
  },

  // --- To-do lists ----------------------------------------------------------

  async addToList(ctx: VerbContext, body?: { item?: string; list?: string }): Promise<{ item: string; listed: boolean; inputCleared: boolean }> {
    if (!body?.item || !body.list) throw new Error('addToList needs the item and the list');
    const item = `${body.item} ${tag()}`;
    await openList(ctx, body.list);
    await type(ctx, target('input', { within: 'div.addRow' }), item, `Type "${item}"`);
    await press(ctx, target('ha-icon-button.addButton', { within: 'hui-todo-list-card' }), 'Press the add button');
    await waitFor(ctx, target('ha-check-list-item', { text: item, within: 'hui-todo-list-card' }), `Wait for "${item}" on the list`);
    const { cleared } = await read<{ cleared: boolean }>(
      ctx,
      `(ha) => { const input = ha.deepAll('input', ha.deepAll('div.addRow')[0] || document)[0]; return { cleared: !!input && input.value === '' }; }`,
      'Read the input after adding',
    );
    ctx.state.set('todoItem', item);
    ctx.state.set('todoList', body.list);
    return { item, listed: true, inputCleared: cleared };
  },

  // Ticking the box beside an item needs that item's own checkbox, which the
  // executor cannot single out in a list; opening the item and marking it
  // done in its editor is the other way people complete an item.
  async completeItem(ctx: VerbContext): Promise<{ item: string; completed: boolean }> {
    const item = remembered(ctx, 'todoItem');
    await press(ctx, target('span.summary', { text: item, within: 'hui-todo-list-card' }), `Open "${item}"`);
    await waitFor(ctx, target('ha-checkbox', { within: 'dialog-todo-item-editor' }), 'Wait for the item editor');
    await press(ctx, target('ha-checkbox', { within: 'dialog-todo-item-editor' }), 'Mark it done');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-todo-item-editor' }), 'Save the item');
    await waitFor(ctx, target('ha-check-list-item.completed', { text: item, within: 'hui-todo-list-card' }), `Wait for "${item}" under Completed`);
    return { item, completed: true };
  },

  async listAfterReload(ctx: VerbContext): Promise<{ item: string; active: boolean; completed: boolean }> {
    const item = remembered(ctx, 'todoItem');
    await openList(ctx, remembered(ctx, 'todoList'));
    await waitFor(ctx, target('ha-check-list-item', { text: item, within: 'hui-todo-list-card' }), `Wait for "${item}"`, 20_000);
    return read(
      ctx,
      `(ha) => {
        const item = ${JSON.stringify(item)};
        const rows = ha.deepAll('ha-check-list-item', ha.deepAll('hui-todo-list-card')[0] || document)
          .filter((row) => (row.innerText || '').split('\\n').map((s) => s.trim()).includes(item));
        return {
          item,
          active: rows.some((row) => !row.classList.contains('completed')),
          completed: rows.some((row) => row.classList.contains('completed')),
        };
      }`,
      `Find "${item}" on the list`,
    );
  },

  // --- Calendar -------------------------------------------------------------

  // One family calendar per home, created the first time through Calendar >
  // Create calendar (a Local Calendar). Events are what each run makes unique:
  // a calendar per run would make the event editor ask which calendar to use,
  // and choosing a row in HA's entity picker does not register in the session
  // browser (the press scrolls the page behind the dialog first).
  async ensureCalendar(ctx: VerbContext, body?: { name?: string }): Promise<{ calendar: string; listed: boolean; createdNow: boolean }> {
    const calendar = body?.name;
    if (!calendar) throw new Error('ensureCalendar needs the calendar name');
    await goto(ctx, '/calendar', 'Open Calendar');
    await waitFor(ctx, target('ha-list-item', { text: 'Create calendar', within: 'ha-panel-calendar' }), 'Wait for My calendars', 20_000);
    const { listed } = await read<{ listed: boolean }>(
      ctx,
      `(ha) => ({ listed: ha.deepAll('ha-dropdown-item', ha.deepAll('ha-panel-calendar')[0] || document).filter(ha.visible).some((item) => ha.text(item) === ${JSON.stringify(calendar)}) })`,
      `Is ${calendar} already in My calendars?`,
    );
    if (!listed) {
      await press(ctx, target('ha-list-item', { text: 'Create calendar', within: 'ha-panel-calendar' }), 'Press Create calendar');
      await type(ctx, target('input[name="calendar_name"]', { within: 'dialog-data-entry-flow' }), calendar, 'Name the calendar');
      await press(ctx, target('ha-button', { text: 'Submit', within: 'dialog-data-entry-flow' }), 'Press Submit');
      await press(ctx, target('ha-button', { text: 'Finish', within: 'dialog-data-entry-flow' }), 'Press Finish', 20_000);
    }
    await waitFor(ctx, target('ha-dropdown-item', { text: calendar, within: 'ha-panel-calendar' }), `Wait for ${calendar} in My calendars`, 15_000);
    ctx.state.set('calendar', calendar);
    return { calendar, listed: true, createdNow: !listed };
  },

  // All-day keeps the event on today's date whatever the time of the run.
  async addAllDayEvent(ctx: VerbContext, body?: { summary?: string }): Promise<{ event: string; calendar: string; added: boolean }> {
    if (!body?.summary) throw new Error('addAllDayEvent needs the event summary');
    const calendar = remembered(ctx, 'calendar');
    const event = `${body.summary} ${tag()}`;
    await press(ctx, target('ha-button', { text: 'Add event' }), 'Press Add event');
    await type(ctx, target('input[name="summary"]', { within: 'dialog-calendar-event-editor' }), event, 'Type what it is');
    // The household calendar is the home's only writable one, so the editor
    // proposes it; anything else means the event would land elsewhere.
    if (!(await calendarFieldShows(ctx, calendar))) throw new Error(`The event editor proposed another calendar than ${calendar}`);
    await press(ctx, target('ha-switch', { text: 'All day', within: 'dialog-calendar-event-editor' }), 'Make it all day');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-calendar-event-editor' }), 'Press Add event');
    await showUpcomingList(ctx);
    await waitFor(ctx, target('.ha-fc-event', { text: event }), `Wait for "${event}" in the list`, 15_000);
    ctx.state.set('calendarEvent', event);
    return { event, calendar, added: true };
  },

  async eventAfterReload(ctx: VerbContext): Promise<{ event: string; shown: boolean; allDay: boolean; details: string; inCalendar: boolean }> {
    const event = remembered(ctx, 'calendarEvent');
    await goto(ctx, '/calendar', 'Reload Calendar');
    await waitFor(ctx, target('ha-list-item', { text: 'Create calendar', within: 'ha-panel-calendar' }), 'Wait for Calendar', 20_000);
    await showUpcomingList(ctx);
    await waitFor(ctx, target('.ha-fc-event', { text: event }), `Wait for "${event}"`, 20_000);
    const { allDay } = await read<{ allDay: boolean }>(
      ctx,
      `(ha) => ({ allDay: ha.deepAll('.ha-fc-event').filter(ha.visible).map((e) => ha.text(e).split('\\n').map((s) => s.trim()))
        .some((lines) => lines.includes(${JSON.stringify(event)}) && lines.includes('All-day')) })`,
      `Read how "${event}" is listed`,
    );
    // Opening the event shows which calendar it belongs to.
    await press(ctx, target('.ha-fc-event', { text: event }), `Open "${event}"`);
    await waitFor(ctx, target('ha-button', { text: 'Edit event', within: 'dialog-calendar-event-detail' }), 'Wait for the event details');
    const { details } = await read<{ details: string }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('dialog-calendar-event-detail')[0];
        const shown = dialog ? ha.deepAll('*', dialog).filter(ha.visible).map(ha.text).filter((t) => t && !t.includes('\\n')) : [];
        return { details: [...new Set(shown)].join(' | ') };
      }`,
      'Read the event details',
    );
    return { event, shown: true, allDay, details, inCalendar: details.split(' | ').includes(remembered(ctx, 'calendar')) };
  },
};

// --- Dashboard toolkit shared by the dashboards-* driver modules ------------
//
// Scenarios name dashboards in plain words ("Home panel"); each run creates its
// own copy with a random tag, because the `ready` instance is shared. These
// helpers remember the real title and path under the plain name, so every
// later step about "Home panel" acts on this run's copy.

export type DashboardKind = 'New dashboard from scratch' | 'Overview (Legacy)' | 'Map' | 'Webpage';

interface KnownDashboard {
  title: string;
  path: string;
}

function knownDashboards(ctx: VerbContext): Record<string, KnownDashboard> {
  const raw = ctx.state.get('dashboards');
  return typeof raw === 'string' ? (JSON.parse(raw) as Record<string, KnownDashboard>) : {};
}

/** The real title and path of the dashboard this scenario calls `given`. */
export function dashboardNamed(ctx: VerbContext, given: string): KnownDashboard {
  const known = knownDashboards(ctx)[given];
  if (!known) throw new Error(`No dashboard "${given}" was made in this scenario: an earlier step must create it`);
  return known;
}

/** The name the screen shows for something this scenario calls `given`. */
export function shownName(ctx: VerbContext, given: string): string {
  return knownDashboards(ctx)[given]?.title ?? given;
}

/**
 * Settings > Dashboards > Add dashboard, from scratch or a ready-made
 * template, named `given` plus a random tag. Returns once the list shows it.
 */
/**
 * Add card > By card: pick the card type. The list draws live previews that
 * change its height while it scrolls, so a press aimed at a card far down can
 * land on its neighbor; the picker's own search narrows the list first.
 */
export async function chooseCardType(ctx: VerbContext, kind: string): Promise<void> {
  await press(ctx, target('ha-tab-group-tab', { text: 'By card', within: 'hui-dialog-create-card' }), 'Switch to By card');
  await type(ctx, target('input', { within: 'ha-input-search' }), kind, `Search the cards for ${kind}`);
  const narrowed = await until(
    ctx,
    `(ha) => ({ done: ha.deepAll('div.card', ha.deepAll('hui-card-picker')[0] || document).filter((c) => ha.visible(c) && (c.innerText || '').split('\\n').map((l) => l.trim()).includes(${JSON.stringify(kind)})).length === 1 })`,
    `Wait for ${kind} alone in the list`,
    10_000,
  );
  if (!narrowed.satisfied) throw new Error(`Searching the cards for ${kind} did not leave one ${kind} card`);
  const card = target('div.card', { text: kind, within: 'hui-card-picker' });
  const editor = target('ha-button[slot="primaryAction"]', { text: 'Save', within: 'hui-dialog-edit-card' });
  await press(ctx, card, `Choose ${kind}`);
  const opened = await until(ctx, `(ha) => ({ done: ha.deepAll('hui-dialog-edit-card').flatMap((d) => ha.deepAll('ha-button', d)).some(ha.visible) })`, `Wait for the ${kind} card editor`, 15_000);
  if (!opened.satisfied) throw new Error(`Choosing ${kind} did not open its card editor`);
  await waitFor(ctx, editor, `The ${kind} card editor`);
}

/**
 * Settings > Areas > Add > Create floor or Create area: name it (and, for a
 * room, pick its floor), then Create. The name field is the dialog's first
 * text field; it gets a marker since CSS cannot pick it by its label.
 */
export async function createInAreas(ctx: VerbContext, kind: 'floor' | 'area', name: string, floor?: string): Promise<void> {
  await goto(ctx, '/config/areas/dashboard', 'Open Areas');
  await press(ctx, target('ha-button', { text: 'Add', within: 'ha-config-areas-dashboard' }), 'Press Add', 20_000);
  await press(ctx, target('ha-dropdown-item', { text: kind === 'floor' ? 'Create floor' : 'Create area' }), `Choose Create ${kind}`);
  const dialog = kind === 'floor' ? 'dialog-floor-registry-detail' : 'dialog-area-registry-detail';
  const marker = Math.random().toString(16).slice(2, 8);
  const found = await until(
    ctx,
    `(ha) => {
      const field = ha.deepAll('input:not([type="checkbox"]):not([type="file"]):not([type="radio"]):not([type="number"])', ha.deepAll('${dialog}')[0] || document).find(ha.visible);
      if (field) field.setAttribute('data-attest-name', '${marker}');
      return { done: !!field };
    }`,
    `Find the ${kind} name field`,
    10_000,
  );
  if (!found.satisfied) throw new Error(`The ${kind} dialog showed no name field`);
  await type(ctx, target(`input[data-attest-name="${marker}"]`), name, `Name the ${kind}`);
  if (floor) await searchAndPick(ctx, target('ha-combo-box-item', { within: 'ha-floor-picker' }), floor, floor, 'the floor picker');
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: dialog }), 'Press Create');
  await until(ctx, `(ha) => ({ done: !ha.deepAll('${dialog}').flatMap((d) => ha.deepAll('ha-button, input', d)).some(ha.visible) })`, `Wait for the ${kind} dialog to close`, 10_000);
  await dialogsSettled(ctx);
}

/**
 * HA opens each dialog with a browser-history entry and, when it closes,
 * steps back off it. Navigating before that step-back lands lets it undo the
 * navigation, so wait until no dialog holds the history.
 */
export async function dialogsSettled(ctx: VerbContext): Promise<void> {
  await until(ctx, `() => ({ done: !(history.state && history.state.dialog) })`, 'Wait for the closed dialog to hand the page back', 10_000);
}

export async function addDashboard(ctx: VerbContext, given: string, kind: DashboardKind, address?: string): Promise<KnownDashboard> {
  const title = `${given} ${tag()}`;
  await goto(ctx, '/config/lovelace/dashboards', 'Open Settings > Dashboards');
  await press(ctx, target('ha-button', { text: 'Add dashboard' }), 'Press Add dashboard', 20_000);
  await press(ctx, target('div.card', { text: kind, within: 'ha-dialog-new-dashboard' }), `Choose ${kind}`);
  const detail = 'dialog-lovelace-dashboard-detail';
  if (kind === 'Webpage') {
    if (!address) throw new Error('A web page dashboard needs its address');
    // A web page starts with its own step: the address, then Next.
    const strategy = 'dialog-lovelace-dashboard-configure-strategy';
    await type(ctx, target('input[name="url"]', { within: strategy }), address, 'Enter the address');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Next', within: strategy }), 'Press Next');
  }
  await type(ctx, target('input[name="title"]', { within: detail }), title, 'Name the dashboard');
  // HA proposes the URL from the title; it is read, never typed.
  const urlPath = await until<{ value: string }>(
    ctx,
    `(ha) => { const input = ha.deepAll('input[name="url_path"]').find(ha.visible); const value = input ? input.value : ''; return { done: value.length > 0, value }; }`,
    'Read the address HA proposes',
    5_000,
  );
  if (!urlPath.satisfied || !urlPath.data) throw new Error(`Add dashboard: no address was proposed for "${title}"`);
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: detail }), 'Press Create');
  // The list is virtualized and grows run after run, so the new row may be
  // off screen; the sidebar entry ("Add to sidebar" is on by default) is not.
  await waitFor(ctx, target('ha-list-item-button', { text: title, within: 'ha-sidebar' }), `Wait for ${title} in the sidebar`, 15_000);
  // The dialog keeps a browser-history entry and steps back when it closes;
  // leaving before that lands would let the step-back undo the next page.
  await until(ctx, `(ha) => ({ done: !ha.deepAll('${detail}').flatMap((d) => ha.deepAll('input[name="title"]', d)).some(ha.visible) })`, 'Wait for the dashboard settings to close', 10_000);
  await dialogsSettled(ctx);
  const known = { title, path: `/${urlPath.data.value}` };
  ctx.state.set('dashboards', JSON.stringify({ ...knownDashboards(ctx), [given]: known }));
  ctx.state.set('dashboardTitle', title);
  ctx.state.set('dashboardPath', known.path);
  ctx.state.set('lastDashboardGiven', given);
  return known;
}

/** The plain name of the dashboard this scenario made last. */
export function lastDashboard(ctx: VerbContext): string {
  const given = ctx.state.get('lastDashboardGiven');
  if (typeof given !== 'string') throw new Error('No dashboard was made in this scenario: an earlier step must create one');
  return given;
}

/** Open a dashboard made in this scenario and wait until it has drawn. */
export async function openDashboard(ctx: VerbContext, given: string): Promise<KnownDashboard> {
  const known = dashboardNamed(ctx, given);
  await goto(ctx, known.path, `Open ${known.title}`);
  await waitFor(ctx, target('hui-view, hui-panel-view, hui-sections-view'), `Wait for ${known.title}`, 20_000);
  return known;
}

/** Enter edit mode on the dashboard that is open. */
export async function startEditing(ctx: VerbContext): Promise<void> {
  const pencil = target('button[aria-label^="Edit dashboard"]');
  await waitFor(ctx, pencil, 'Wait for the dashboard', 15_000);
  await press(ctx, pencil, 'Edit the dashboard');
  await waitFor(ctx, target('ha-button.exit-edit-mode', { text: 'Done' }), 'Wait for edit mode', 15_000);
}

/** Leave edit mode; a storage dashboard saves each change as it is made. */
export async function stopEditing(ctx: VerbContext): Promise<void> {
  await press(ctx, target('ha-button.exit-edit-mode', { text: 'Done' }), 'Press Done', 15_000);
  await waitFor(ctx, target('button[aria-label^="Edit dashboard"]'), 'Wait to leave edit mode');
}

/** From edit mode: dashboard menu > Raw configuration editor. */
export async function openRawEditor(ctx: VerbContext): Promise<void> {
  await press(ctx, target('ha-icon-button#dashboardmenu'), 'Open the dashboard menu');
  await press(ctx, target('ha-dropdown-item', { text: 'Raw configuration editor' }), 'Choose Raw configuration editor');
  await waitFor(ctx, target('.cm-content', { within: 'hui-editor' }), 'Wait for the YAML of the whole dashboard', 15_000);
}

/** The YAML the raw configuration editor shows right now. */
export async function rawEditorText(ctx: VerbContext): Promise<string> {
  const { text } = await read<{ text: string }>(
    ctx,
    `(ha) => { const content = ha.deepAll('.cm-content', ha.deepAll('hui-editor')[0] || document)[0]; return { text: content ? content.innerText : '' }; }`,
    'Read the dashboard YAML',
  );
  return text;
}

/** Raw configuration editor: replace everything, save, close. */
export async function replaceRawYaml(ctx: VerbContext, yaml: string): Promise<void> {
  await paste(ctx, target('.cm-content', { within: 'hui-editor' }), yaml, 'Paste the dashboard YAML');
  await press(ctx, target('ha-button', { text: 'Save', within: 'hui-editor' }), 'Save the YAML');
  // Saved once the editor stops offering to save.
  const saved = await until(
    ctx,
    `(ha) => { const save = ha.deepAll('ha-button', ha.deepAll('hui-editor')[0] || document).find((b) => ha.text(b) === 'Save'); return { done: !!save && ha.disabled(save) }; }`,
    'Wait for the YAML to be saved',
    10_000,
  );
  if (!saved.satisfied) throw new Error('Raw configuration editor: Save never completed');
  await closeRawEditor(ctx);
}

export async function closeRawEditor(ctx: VerbContext): Promise<void> {
  await press(ctx, target('button[aria-label="Close"]', { within: 'hui-editor' }), 'Close the YAML editor');
  await waitFor(ctx, target('ha-button.exit-edit-mode', { text: 'Done' }), 'Back to the dashboard editor', 15_000);
  await dialogsSettled(ctx);
}

/**
 * Give a dashboard made in this scenario the given configuration, the way a
 * power user does it: edit, Raw configuration editor, replace, save.
 */
export async function setDashboardYaml(ctx: VerbContext, given: string, yaml: string): Promise<void> {
  await openDashboard(ctx, given);
  await startEditing(ctx);
  await openRawEditor(ctx);
  await replaceRawYaml(ctx, yaml);
  await stopEditing(ctx);
}

/**
 * Titles in the Settings > Dashboards list as drawn now (no navigation). The
 * list is virtualized: pass `search` to narrow it with its own search box so
 * the row asked about is drawn even when the list is long.
 */
export async function listedDashboardTitles(ctx: VerbContext, search?: string): Promise<string[]> {
  await waitFor(ctx, target('ha-button', { text: 'Add dashboard' }), 'Wait for the list of dashboards', 20_000);
  if (search) {
    await type(ctx, target('input', { within: 'ha-input-search' }), search, `Search the list for ${search}`);
    // The table filters as it is typed into; wait until no row that does
    // not match is drawn.
    await until(ctx, `(ha) => ({ done: ha.deepAll('div.mdc-data-table__row.clickable').filter(ha.visible).every((r) => (r.innerText || '').includes(${JSON.stringify(search)})) })`, 'Wait for the list to filter', 5_000);
  }
  const { titles } = await read<{ titles: string[] }>(
    ctx,
    `(ha) => ({ titles: ha.deepAll('div.mdc-data-table__row.clickable').filter(ha.visible).map((row) => (row.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean)[0] || '') })`,
    'Read the list of dashboards',
  );
  return titles;
}

/** Sidebar entries as drawn now (no navigation). */
export async function sidebarItems(ctx: VerbContext): Promise<string[]> {
  await waitFor(ctx, target('ha-list-item-button', { within: 'ha-sidebar' }), 'Wait for the sidebar', 20_000);
  const { items } = await read<{ items: string[] }>(
    ctx,
    `(ha) => ({ items: ha.deepAll('ha-list-item-button', ha.deepAll('ha-sidebar')[0] || document).filter(ha.visible).map((item) => {
      const headline = ha.deepAll('[slot="headline"]', item)[0];
      return (headline ? ha.text(headline) : ha.text(item).split('\\n').map((s) => s.trim()).filter(Boolean).join(' ')).trim();
    }) })`,
    'Read the sidebar',
  );
  return items;
}

// --- Helpers that dispatch (they live here so the session bundle has them). ---

/**
 * A picker is ready for input once its list has rendered (the list renders
 * only after the popover's opening animation ends). A plain ha-ui wait,
 * without the screenshot `waitFor` adds, so nothing else happens while the
 * popover is open.
 */
async function pickerReady(ctx: VerbContext): Promise<void> {
  const outcome = await ctx.dispatch({
    executor: 'ha-ui',
    kind: 'wait',
    payload: { target: target('ha-list-item-option', { within: 'ha-picker-combo-box' }), timeoutMs: null, label: 'Wait for the picker list' },
  } as HaUiAction);
  if (outcome.status !== 'completed') throw new Error(`Wait for the picker list: ${outcome.diagnostics?.[0]?.message ?? outcome.status}`);
}

/**
 * Switch the calendar to its "List (7 days)" view. The month view caps each
 * day at a few events and hides the rest behind "+N more", so an event added
 * to a busy day would not be on screen there.
 */
async function showUpcomingList(ctx: VerbContext): Promise<void> {
  // The view buttons are icons; the label sits on the icon inside the button.
  await press(ctx, target('[aria-label="List (7 days)"]', { within: 'ha-full-calendar' }), 'Show the next 7 days as a list');
}

async function calendarFieldShows(ctx: VerbContext, calendar: string): Promise<boolean> {
  const { shows } = await read<{ shows: boolean }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('dialog-calendar-event-editor')[0];
      const field = dialog && ha.deepAll('ha-picker-field', dialog).find(ha.visible);
      // The field shows the chosen calendar's name as its own line.
      return { shows: !!field && ha.deepAll('*', field).filter(ha.visible).map(ha.text).includes(${JSON.stringify(calendar)}) };
    }`,
    'Read which calendar the event goes in',
  );
  return shows;
}

/** Open the lock's details and press its big lock switch. */
async function flipLock(ctx: VerbContext, lock: string, label: 'Lock' | 'Unlock'): Promise<void> {
  await press(ctx, lockTile(lock), `Open ${lock}`);
  await waitFor(ctx, target('ha-control-switch', { within: 'more-info-lock' }), `Wait for the ${lock} controls`);
  await press(ctx, target('ha-control-switch', { within: 'more-info-lock' }), `${label} ${lock}`);
  await press(ctx, target('button[aria-label="Close"]', { within: MORE_INFO }), 'Close the details');
}

async function startAddingACard(ctx: VerbContext): Promise<void> {
  const title = remembered(ctx, 'dashboardTitle');
  await waitFor(ctx, target('button[aria-label^="Edit dashboard"]'), `Wait for ${title}`, 15_000);
  await press(ctx, target('button[aria-label^="Edit dashboard"]'), `Edit ${title}`);
  await press(ctx, target('button[aria-label="Add card"]', { within: 'hui-sections-view' }), 'Press Add card', 15_000);
  await waitFor(ctx, target('ha-tab-group-tab', { text: 'By card', within: 'hui-dialog-create-card' }), 'Wait for the Add to dashboard dialog');
}

/** Leave edit mode; a sections dashboard saves each change as it is made. */
async function finishEditing(ctx: VerbContext): Promise<void> {
  await press(ctx, target('ha-button.exit-edit-mode', { text: 'Done' }), 'Press Done', 15_000);
  await waitFor(ctx, target('button[aria-label^="Edit dashboard"]'), 'Wait to leave edit mode');
}

async function readSwitch(ctx: VerbContext, entity: string): Promise<{ before: string }> {
  await waitFor(ctx, tileCard(entity), `Wait for ${entity}`, 20_000);
  const { state } = await readTile(ctx, entity, `Read ${entity}`);
  return { before: state };
}

async function openList(ctx: VerbContext, list: string): Promise<void> {
  await goto(ctx, '/todo', 'Open To-do lists');
  await press(ctx, target('ha-dropdown-item', { text: list, within: 'ha-panel-todo' }), `Open ${list}`, 20_000);
  await waitFor(ctx, target('input', { within: 'div.addRow' }), `Wait for ${list}`);
}

/**
 * The picker list a press just opened. It is replaced once while it opens,
 * so only one that stays the same element for half a second is the one a
 * person types into; it gets a marker so the search and the pick land in it.
 */
async function steadyPicker(ctx: VerbContext): Promise<string | null> {
  const marker = Math.random().toString(16).slice(2, 8);
  const opened = await until(
    ctx,
    `(ha) => {
      const box = ha.deepAll('ha-picker-combo-box').find((b) => ha.deepAll('input', b).some(ha.visible));
      const seen = window.__attestPickerSeen;
      if (!box || !seen || seen.box !== box) { window.__attestPickerSeen = box ? { box, at: Date.now() } : null; return { done: false }; }
      if (Date.now() - seen.at < 500) return { done: false };
      window.__attestPickerSeen = null;
      box.setAttribute('data-attest-picker', '${marker}');
      return { done: true };
    }`,
    'Wait for the list to open',
    5_000,
  );
  return opened.satisfied ? `ha-picker-combo-box[data-attest-picker="${marker}"]` : null;
}

/** Open the picker behind `field`, narrow it by search (unless empty) and pick the option. */
export async function searchAndPick(ctx: VerbContext, field: HaTarget, search: string, option: string, what: string): Promise<void> {
  await press(ctx, field, `Open ${what}`);
  let list = await steadyPicker(ctx);
  // A press that landed while the field was still drawing opens nothing.
  if (!list) {
    await press(ctx, field, `Open ${what} again`);
    list = await steadyPicker(ctx);
  }
  if (!list) throw new Error(`${what} never opened its list`);
  // No search when typing would add a look-alike (a color picker offers the
  // typed text as a custom color too).
  if (search) await type(ctx, target('input', { within: list }), search, `Search for ${search}`);
  await press(ctx, target('ha-list-item-option', { text: option, within: list }), `Pick ${option}`);
}

export const verbsMeta = {
  ensureLightOn: { title: 'Make sure the light is on' },
  switchOff: { title: 'Switch the light off' },
  lightAfterReload: { title: 'Read the light after a reload' },
  latestActivity: { title: 'Read the newest Activity entry' },
  ensureUnlocked: { title: 'Make sure the door is unlocked' },
  lock: { title: 'Lock the door' },
  securityAfterReload: { title: 'Read the door and its activity after a reload' },
  batteries: { title: 'Read the batteries' },
  createDashboard: { title: 'Create a dashboard' },
  addEntityCard: { title: 'Add a card by picking the device' },
  addShortcut: { title: 'Add a shortcut card' },
  dashboardAfterReload: { title: 'Read the dashboard after a reload' },
  flipFromCard: { title: "Use the card's switch" },
  cardStateAfterReload: { title: 'Read the card after a reload' },
  tapShortcut: { title: 'Tap the shortcut' },
  onPage: { title: 'Check which page is open' },
  summarySays: { title: 'Read an Overview summary' },
  raiseTarget: { title: 'Turn the thermostat up' },
  climateAfterReload: { title: 'Read the thermostat after a reload' },
  addToList: { title: 'Add an item to the list' },
  completeItem: { title: 'Mark the item done' },
  listAfterReload: { title: 'Read the list after a reload' },
  ensureCalendar: { title: 'Keep a family calendar' },
  addAllDayEvent: { title: 'Add an all-day event' },
  eventAfterReload: { title: 'Read the event after a reload' },
};
