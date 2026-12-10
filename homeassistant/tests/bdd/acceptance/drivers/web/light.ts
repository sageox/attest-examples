import type { JsonObject, VerbContext } from '@sageox/attest';

import { goto, observe, press, read, target, type, until, waitFor } from './home.js';
import { FLOW, MORE_INFO, deleteHelperEntity, finishHelper, markOne, markTile, startHelper, TILE_INFO } from './more-info.js';

// The Lights dashboard (/light, src/panels/light in home-assistant/frontend):
// one block per room, in the order Home Assistant lists rooms. A block is the
// room's heading, its "all lights" switch (a toggle-group card on wide
// screens; a power badge on the heading on narrow ones), then one tile per
// light. Lights in no room come last, under no room heading.

// Page-side source: every room block on a room-by-room dashboard (Lights,
// Climate, Security), in screen order.
// A section's cards are siblings in its shadow root, so their order there is
// the order a person reads them.
export const ROOMS = `
  const deepText = (el) => {
    const parts = [el.innerText || ''];
    for (const root of ha.deepAll('*', el).map((e) => e.shadowRoot).filter(Boolean)) {
      for (const child of root.children) if (child.checkVisibility && child.checkVisibility({ visibilityProperty: true })) parts.push(child.innerText || '');
    }
    return parts.join('\\n').split('\\n').map((s) => s.trim()).filter(Boolean);
  };
  ${TILE_INFO}
  const tileOf = (card) => {
    const info = ha.deepAll('ha-tile-info', card)[0];
    return info ? tileInfo(info) : null;
  };
  const rooms = [];
  let current = { room: '', lights: [], switchCard: null };
  rooms.push(current);
  for (const section of ha.deepAll('hui-grid-section').filter(ha.visible)) {
    const cards = section.shadowRoot ? [...section.shadowRoot.querySelectorAll('hui-card')] : [];
    for (const wrapper of cards) {
      const card = ha.deepAll('hui-heading-card, hui-tile-card, hui-toggle-group-card', wrapper)[0];
      if (!card || !ha.visible(card)) continue;
      if (card.tagName === 'HUI-HEADING-CARD') {
        // The heading text a person reads; the card's own config says the same.
        const config = card._config || card.config;
        const heading = config && config.heading ? String(config.heading) : deepText(card)[0] || '';
        current = { room: heading, lights: [], switchCard: null };
        rooms.push(current);
      } else if (card.tagName === 'HUI-TOGGLE-GROUP-CARD') {
        current.switchCard = card;
      } else {
        const tile = tileOf(card);
        if (tile) current.lights.push(tile);
      }
    }
  }
`;

interface Room extends JsonObject {
  room: string;
  lights: { name: string; state: string }[];
}

async function readRooms(ctx: VerbContext, label: string): Promise<Room[]> {
  const { rooms } = await read<{ rooms: Room[] }>(
    ctx,
    `(ha) => {
      ${ROOMS}
      return { rooms: rooms.filter((r) => r.room || r.lights.length).map((r) => ({ room: r.room, lights: r.lights })) };
    }`,
    label,
  );
  return rooms;
}

async function openLights(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/light', 'Open the Lights dashboard');
  await waitFor(ctx, target('hui-tile-card', { within: 'ha-panel-light' }), 'Wait for the lights', 20_000);
}

/** Whether Home Assistant has a light by this exact name (what the frontend lists). */
async function lightNamed(ctx: VerbContext, name: string): Promise<boolean> {
  const { found } = await read<{ found: boolean }>(
    ctx,
    `() => ({ found: Object.values(document.querySelector('home-assistant').hass.states).some((s) => s.entity_id.startsWith('light.') && s.attributes.friendly_name === ${JSON.stringify(name)}) })`,
    `Look for a light named ${name}`,
  );
  return found;
}

export const verbs = {
  // Switch the light on from its own tile on the Lights dashboard, if it is
  // not on already.
  async ensureOn(ctx: VerbContext, body?: { light?: string }): Promise<{ light: string; on: boolean }> {
    const light = body?.light;
    if (!light) throw new Error('ensureOn needs the light name');
    await openLights(ctx);
    const toggle = target(`[aria-label="Toggle ${light}"]`);
    await waitFor(ctx, toggle, `Wait for ${light}`, 20_000);
    const isOn = `(ha) => {
      ${TILE_INFO}
      const info = ha.deepAll('ha-tile-info').filter(ha.visible).find((i) => tileInfo(i).name === ${JSON.stringify(light)});
      const state = info ? tileInfo(info).state : '';
      return { done: !!info && state !== '' && state !== 'Off', state };
    }`;
    const now = await until<{ state: string }>(ctx, isOn, `Is ${light} on?`, 1_000);
    if (!now.satisfied) {
      await press(ctx, toggle, `Switch ${light} on`);
      const after = await until<{ state: string }>(ctx, isOn, `Wait for ${light} to show on`, 10_000);
      return { light, on: after.satisfied };
    }
    return { light, on: true };
  },

  // Which room the Lights dashboard lists the light under, and whether its
  // tile says it is on.
  async lightUnderRoom(ctx: VerbContext, body?: { light?: string; room?: string }): Promise<{ light: string; room: string; listedUnder: string; state: string; underRoom: boolean; shownOn: boolean }> {
    const light = body?.light;
    const room = body?.room;
    if (!light || !room) throw new Error('lightUnderRoom needs the light and the room');
    await waitFor(ctx, target('hui-heading-card', { within: 'ha-panel-light' }), 'Wait for the rooms', 20_000);
    const rooms = await readRooms(ctx, 'Read the lights room by room');
    const owner = rooms.find((r) => r.lights.some((l) => l.name === light));
    const tile = owner?.lights.find((l) => l.name === light);
    const state = tile?.state ?? '';
    return { light, room, listedUnder: owner?.room ?? '', state, underRoom: owner?.room === room, shownOn: state !== '' && state !== 'Off' };
  },

  // The room's own "all lights" switch: the toggle-group card under the
  // room's heading. Waits until every light in that room reads Off.
  async switchOffRoom(ctx: VerbContext, body?: { room?: string }): Promise<{ room: string; lights: string[]; allOff: boolean }> {
    const room = body?.room;
    if (!room) throw new Error('switchOffRoom needs the room');
    await waitFor(ctx, target('hui-heading-card', { within: 'ha-panel-light' }), 'Wait for the rooms', 20_000);
    const icon = await markOne(
      ctx,
      `(ha) => {
        ${ROOMS}
        const block = rooms.find((r) => r.room === ${JSON.stringify(room)});
        if (!block || !block.switchCard) return [];
        return [ha.deepAll('ha-tile-icon', block.switchCard).find(ha.visible)];
      }`,
      `Find the switch for all lights in ${room}`,
    );
    await press(ctx, target(icon), `Switch off all lights in ${room}`);
    const off = await until<{ lights: string[] }>(
      ctx,
      `(ha) => {
        ${ROOMS}
        const block = rooms.find((r) => r.room === ${JSON.stringify(room)});
        const lights = block ? block.lights : [];
        return { done: lights.length > 0 && lights.every((l) => l.state === 'Off'), lights: lights.map((l) => l.name + ': ' + l.state) };
      }`,
      `Wait for every light in ${room} to read Off`,
      10_000,
    );
    return { room, lights: off.data?.lights ?? [], allOff: off.satisfied };
  },

  // A light group (Settings > Helpers > Create helper > Group > Light group)
  // holding the room's lights: its details set every light in it at once. A
  // group by this name left by an earlier run is deleted first, so the name
  // the steps use is the group's own.
  async haveLightGroup(ctx: VerbContext, body?: { group?: string; first?: string; second?: string }): Promise<{ group: string; leftover: boolean; members: string[]; made: boolean }> {
    const { group, first, second } = body ?? {};
    if (!group || !first || !second) throw new Error('haveLightGroup needs the group and its two lights');
    await goto(ctx, '/config/entities', 'Open Settings > Entities');
    await waitFor(ctx, target('input', { within: 'ha-input-search' }), 'Wait for the entities', 20_000);
    const leftover = await lightNamed(ctx, group);
    if (leftover && !(await deleteHelperEntity(ctx, group))) throw new Error(`Could not remove the light group "${group}" an earlier run left`);
    await startHelper(ctx, 'Group', 'Light group');
    // The name is the form's first text field; it gets a marker since CSS
    // cannot pick a field by its label.
    const marker = Math.random().toString(16).slice(2, 8);
    const named = await until(
      ctx,
      `(ha) => {
        const field = ha.deepAll('input:not([type="checkbox"]):not([type="file"]):not([type="radio"])', ha.deepAll('${FLOW}')[0] || document).find(ha.visible);
        if (field) field.setAttribute('data-attest-name', '${marker}');
        return { done: !!field };
      }`,
      'Find the group name field',
      10_000,
    );
    if (!named.satisfied) throw new Error('The light group form showed no name field');
    await type(ctx, target(`input[data-attest-name="${marker}"]`), group, `Name it ${group}`);
    for (const [index, member] of [first, second].entries()) {
      // The first light goes in the empty picker; the next through "Add
      // entity", which appears below the lights chosen so far.
      const add = index === 0
        ? target('ha-combo-box-item', { textIncludes: 'Select an entity', within: FLOW })
        : target('ha-button', { text: 'Add entity', within: FLOW });
      await press(ctx, add, 'Add a light to the group');
      const search = target('input', { within: 'ha-picker-combo-box' });
      await waitFor(ctx, search, 'Wait for the entity search');
      await type(ctx, search, member, `Search for ${member}`);
      await press(ctx, target('ha-list-item-option', { text: member }), `Pick ${member}`);
      await waitFor(ctx, target('ha-combo-box-item', { textIncludes: member, within: FLOW }), `Wait for ${member} in the group`);
    }
    await finishHelper(ctx);
    const made = await observe<{ members: string[] }>(
      ctx,
      '/api/states',
      `(states) => {
        const g = states.find((s) => s.entity_id.startsWith('light.') && s.attributes.friendly_name === ${JSON.stringify(group)});
        const ids = g && Array.isArray(g.attributes.entity_id) ? g.attributes.entity_id : [];
        const members = ids.map((id) => { const m = states.find((s) => s.entity_id === id); return m ? String(m.attributes.friendly_name) : id; });
        return { done: members.includes(${JSON.stringify(first)}) && members.includes(${JSON.stringify(second)}), members };
      }`,
      `Wait for ${group} to hold ${first} and ${second}`,
    );
    return { group, leftover, members: made.data?.members ?? [], made: made.satisfied };
  },

  // On the Lights dashboard: press the light's tile, which opens its details.
  async openFromLights(ctx: VerbContext, body?: { light?: string }): Promise<{ light: string; opened: boolean }> {
    const light = body?.light;
    if (!light) throw new Error('openFromLights needs the light');
    await waitFor(ctx, target('hui-tile-card', { within: 'ha-panel-light' }), 'Wait for the lights', 20_000);
    const found = await until(
      ctx,
      `(ha) => { ${TILE_INFO} return { done: ha.deepAll('ha-tile-info').filter(ha.visible).some((i) => tileInfo(i).name === ${JSON.stringify(light)}) }; }`,
      `Look for the ${light} tile`,
      15_000,
    );
    if (!found.satisfied) throw new Error(`The Lights dashboard shows no tile for ${light}`);
    await press(ctx, target(await markTile(ctx, light)), `Open ${light}`);
    await waitFor(ctx, target('ha-more-info-info', { within: MORE_INFO }), `Wait for the details of ${light}`);
    return { light, opened: true };
  },

  async deleteLightGroup(ctx: VerbContext, body?: { group?: string }): Promise<{ group: string; deleted: boolean }> {
    const group = body?.group;
    if (!group) throw new Error('deleteLightGroup needs the group');
    return { group, deleted: await deleteHelperEntity(ctx, group) };
  },
};

export const verbsMeta = {
  ensureOn: { title: 'Make sure the light is on' },
  lightUnderRoom: { title: 'Find the light under its room' },
  switchOffRoom: { title: 'Switch off all lights in a room' },
  haveLightGroup: { title: 'Have a light group for a room' },
  openFromLights: { title: 'Open a light from the Lights dashboard' },
  deleteLightGroup: { title: 'Delete the light group' },
};
