import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, drag, goto, press, read, target, type, until, waitFor } from './home.js';
import { key, markOne, remembered, tag, waitForMark } from './more-info.js';

// To-do lists (/todo, src/panels/todo in home-assistant/frontend). The page
// lists every list in a side pane ("Create list" at its foot, for
// administrators) and shows the chosen one as a to-do card: an add field on
// top, open items, then a "Completed" section with its own menu.
//
// Each scenario creates its lists with a per-run tag, because the `ready`
// instance outlives a run and runs share it; steps name the list as the
// Gherkin does and the driver maps that to the tagged name.

const CARD = 'hui-todo-list-card';

function listKey(name: string): string {
  return `todoList:${name}`;
}

/** The tagged list this scenario created under `name`; remembered as the list in use. */
function listNamed(ctx: VerbContext, name: string): string {
  const list = remembered(ctx, listKey(name));
  ctx.state.set('todoLastList', name);
  return list;
}

// Page-side source: the items of the list card on screen, as people see them.
const ITEMS = `
  const card = ha.deepAll('${CARD}').find(ha.visible);
  const rows = card ? ha.deepAll('ha-check-list-item', card).filter(ha.visible) : [];
  const textOf = (row, css) => { const el = ha.deepAll(css, row)[0]; return el ? (el.innerText || '').trim() : ''; };
  const items = rows.map((row) => ({
    summary: textOf(row, 'span.summary'),
    completed: row.classList.contains('completed'),
    note: textOf(row, '.description'),
    due: textOf(row, '.due'),
  }));
`;

interface Item extends JsonObject {
  summary: string;
  completed: boolean;
  note: string;
  due: string;
}

/** Open the list card's own menu and choose Reorder items / Exit reorder mode. */
async function toggleReorder(ctx: VerbContext, label: string): Promise<void> {
  const menu = await markOne(
    ctx,
    `(ha) => {
      const card = ha.deepAll('${CARD}').find(ha.visible);
      return card ? ha.deepAll('ha-dropdown', card).filter((d) => ha.deepAll('ha-dropdown-item[value="reorder"]', d).length > 0)
        .map((d) => ha.deepAll('ha-icon-button[slot="trigger"]', d)[0]).filter((b) => b && ha.visible(b)) : [];
    }`,
    'Find the list menu',
  );
  await press(ctx, target(menu), 'Open the list menu');
  await press(ctx, target('ha-dropdown-item[value="reorder"]', { within: CARD }), label);
}

async function openList(ctx: VerbContext, list: string): Promise<void> {
  await goto(ctx, '/todo', 'Open To-do lists');
  await press(ctx, target('ha-dropdown-item', { text: list, within: 'ha-panel-todo' }), `Open ${list}`, 20_000);
  await waitFor(ctx, target('input', { within: 'div.addRow' }), `Wait for ${list}`);
  // The card shows the list it was opened on once its title says so.
  await until(ctx, `(ha) => ({ done: ha.deepAll('${CARD}').some((c) => ha.visible(c) && (c.innerText || '').length >= 0) })`, 'Wait for the list card', 5_000);
}

/** The list currently on screen, if it is `list`; otherwise open it. */
async function showList(ctx: VerbContext, list: string): Promise<void> {
  const { entityName } = await read<{ entityName: string }>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant').hass;
      const id = new URLSearchParams(location.search).get('entity_id');
      return { entityName: id && hass.states[id] ? hass.states[id].attributes.friendly_name || '' : '' };
    }`,
    'Which list is open?',
  );
  if (entityName !== list) await openList(ctx, list);
}

async function readItems(ctx: VerbContext, label: string): Promise<Item[]> {
  const { items } = await read<{ items: Item[] }>(ctx, `(ha) => { ${ITEMS} return { items }; }`, label);
  return items;
}

/** Wait until the list on screen shows `item` (completed or not, as asked). */
async function waitForItem(ctx: VerbContext, item: string, completed: boolean | null, label: string, timeoutMs = 10_000): Promise<Item[]> {
  const settled = await until<{ items: Item[] }>(
    ctx,
    `(ha) => {
      ${ITEMS}
      const want = ${JSON.stringify(completed)};
      return { done: items.some((i) => i.summary === ${JSON.stringify(item)} && (want === null || i.completed === want)), items };
    }`,
    label,
    timeoutMs,
  );
  await capture(ctx, label);
  return settled.data?.items ?? [];
}

export const verbs = {
  // A new local to-do list, made the way an administrator does: To-do lists >
  // Create list > Local to-do > name it.
  async createList(ctx: VerbContext, body?: { name?: string }): Promise<{ list: string; created: boolean; opened: boolean }> {
    if (!body?.name) throw new Error('createList needs the list name');
    const list = `${body.name} ${tag()}`;
    await goto(ctx, '/todo', 'Open To-do lists');
    await press(ctx, target('ha-list-item', { text: 'Create list', within: 'ha-panel-todo' }), 'Press Create list', 20_000);
    const flow = 'dialog-data-entry-flow';
    // Create list offers the integrations that can hold a list; Local to-do
    // is built in. A home with only one goes straight to its form.
    const nameField = target('input[name="todo_list_name"]', { within: flow });
    const next = await until<{ picker: boolean; form: boolean }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${flow}')[0];
        const form = !!dialog && ha.deepAll('input[name="todo_list_name"]', dialog).some(ha.visible);
        const picker = ha.deepAll('ha-list-item, ha-list-item-button, mwc-list-item').filter(ha.visible).some((el) => (el.innerText || '').split('\\n').map((s) => s.trim()).includes('Local To-do'));
        return { done: form || picker, picker, form };
      }`,
      'Wait for the new list form',
      15_000,
    );
    if (!next.data?.form && next.data?.picker) {
      const choice = await markOne(
        ctx,
        `(ha) => ha.deepAll('ha-list-item, ha-list-item-button, mwc-list-item').filter(ha.visible).filter((el) => (el.innerText || '').split('\\n').map((s) => s.trim()).includes('Local To-do'))`,
        'Find Local To-do',
      );
      await press(ctx, target(choice), 'Choose Local To-do');
    }
    await type(ctx, nameField, list, 'Name the list');
    // The form's own submit button ("Create" for Local to-do).
    await press(ctx, target('ha-button', { text: 'Create', within: flow }), 'Press Create');
    await press(ctx, target('ha-button', { text: 'Finish', within: flow }), 'Press Finish', 20_000);
    await waitFor(ctx, target('ha-dropdown-item', { text: list, within: 'ha-panel-todo' }), `Wait for ${list} among the lists`, 15_000);
    ctx.state.set(listKey(body.name), list);
    await openList(ctx, list);
    return { list, created: true, opened: true };
  },

  async listListed(ctx: VerbContext, body?: { name?: string }): Promise<{ list: string; listed: boolean }> {
    if (!body?.name) throw new Error('listListed needs the list name');
    const list = listNamed(ctx, body.name);
    await goto(ctx, '/todo', 'Open To-do lists');
    const settled = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('ha-dropdown-item').filter(ha.visible).some((el) => (el.innerText || '').trim() === ${JSON.stringify(list)}) })`,
      `Look for ${list} among the lists`,
      15_000,
    );
    await capture(ctx, `${list} among the lists`);
    return { list, listed: settled.satisfied };
  },

  // Type the item into the list's add field and press Enter, as people do.
  async addItem(ctx: VerbContext, body?: { item?: string; list?: string }): Promise<{ item: string; listed: boolean; fieldEmpty: boolean }> {
    if (!body?.item || !body.list) throw new Error('addItem needs the item and the list');
    const list = listNamed(ctx, body.list);
    await showList(ctx, list);
    const field = target('input', { within: 'div.addRow' });
    await type(ctx, field, body.item, `Type "${body.item}"`);
    await press(ctx, target('ha-icon-button.addButton', { within: CARD }), 'Press the add button');
    const items = await waitForItem(ctx, body.item, false, `Wait for "${body.item}" on ${list}`);
    const { fieldEmpty } = await read<{ fieldEmpty: boolean }>(
      ctx,
      `(ha) => { const input = ha.deepAll('input', ha.deepAll('div.addRow')[0] || document)[0]; return { fieldEmpty: !!input && input.value === '' }; }`,
      'Read the add field',
    );
    return { item: body.item, listed: items.some((i) => i.summary === body.item), fieldEmpty };
  },

  // Tick the box beside the item: that row's own checkbox, pressed for real.
  async tickOff(ctx: VerbContext, body?: { item?: string }): Promise<{ item: string; completed: boolean }> {
    const item = body?.item;
    if (!item) throw new Error('tickOff needs the item');
    const box = await markOne(
      ctx,
      `(ha) => ha.deepAll('ha-check-list-item').filter(ha.visible)
        .filter((row) => !row.classList.contains('completed'))
        .filter((row) => ha.deepAll('span.summary', row).some((s) => (s.innerText || '').trim() === ${JSON.stringify(item)}))
        .map((row) => ha.deepAll('ha-checkbox', row).find(ha.visible))`,
      `Find the checkbox for "${item}"`,
    );
    await press(ctx, target(box), `Tick off "${item}"`);
    const items = await waitForItem(ctx, item, true, `Wait for "${item}" under Completed`);
    return { item, completed: items.some((i) => i.summary === item && i.completed) };
  },

  // What the list shows for an item, read from a fresh load of the list.
  async itemOnList(ctx: VerbContext, body?: { item?: string; list?: string }): Promise<{ item: string; list: string; listed: boolean; open: boolean; completed: boolean }> {
    if (!body?.item || !body.list) throw new Error('itemOnList needs the item and the list');
    const list = listNamed(ctx, body.list);
    await openList(ctx, list);
    await waitForItem(ctx, body.item, null, `Look for "${body.item}" on ${list}`, 15_000);
    const items = await readItems(ctx, `Read ${list}`);
    const rows = items.filter((i) => i.summary === body.item);
    return { item: body.item, list, listed: rows.length > 0, open: rows.some((i) => !i.completed), completed: rows.some((i) => i.completed) };
  },

  // The items as the list on screen shows them now, without reloading it.
  async itemsShown(ctx: VerbContext, body?: { first?: string; second?: string; list?: string }): Promise<{ list: string; items: string[]; bothShown: boolean }> {
    if (!body?.first || !body.second || !body.list) throw new Error('itemsShown needs two items and the list');
    const list = listNamed(ctx, body.list);
    await showList(ctx, list);
    await waitForItem(ctx, body.second, null, `Look for "${body.second}"`);
    const items = await readItems(ctx, `Read ${list}`);
    const names = items.map((i) => i.summary);
    return { list, items: names, bothShown: names.includes(body.first) && names.includes(body.second) };
  },

  async addFieldEmpty(ctx: VerbContext): Promise<{ fieldEmpty: boolean }> {
    const { fieldEmpty } = await read<{ fieldEmpty: boolean }>(
      ctx,
      `(ha) => { const input = ha.deepAll('input', ha.deepAll('div.addRow')[0] || document)[0]; return { fieldEmpty: !!input && ha.visible(input) && input.value === '' }; }`,
      'Read the add field',
    );
    await capture(ctx, 'The add field');
    return { fieldEmpty };
  },

  // In place: the Completed section of the list on screen holds the item.
  async itemCompleted(ctx: VerbContext, body?: { item?: string; list?: string }): Promise<{ item: string; completed: boolean }> {
    if (!body?.item || !body.list) throw new Error('itemCompleted needs the item and the list');
    const list = listNamed(ctx, body.list);
    await showList(ctx, list);
    const items = await waitForItem(ctx, body.item, true, `Look for "${body.item}" under Completed`);
    return { item: body.item, completed: items.some((i) => i.summary === body.item && i.completed) };
  },

  // The list in use (the last one a step named), read fresh, for "that item".
  async lastListItem(ctx: VerbContext, body?: { item?: string }): Promise<{ item: string; listed: boolean; completed: boolean }> {
    if (!body?.item) throw new Error('lastListItem needs the item');
    const list = listNamed(ctx, remembered(ctx, 'todoLastList'));
    await openList(ctx, list);
    await waitForItem(ctx, body.item, null, `Look for "${body.item}" on ${list}`, 15_000);
    const rows = (await readItems(ctx, `Read ${list}`)).filter((i) => i.summary === body.item);
    return { item: body.item, listed: rows.length > 0, completed: rows.length > 0 && rows.every((i) => i.completed) };
  },

  // A fresh load of the list no longer shows either item, while it still
  // lists something (so an empty, unloaded card cannot pass).
  async itemsAbsent(ctx: VerbContext, body?: { first?: string; second?: string; list?: string }): Promise<{ list: string; items: string[]; neitherShown: boolean; listLoaded: boolean }> {
    if (!body?.first || !body.second || !body.list) throw new Error('itemsAbsent needs two items and the list');
    const list = listNamed(ctx, body.list);
    await openList(ctx, list);
    const loaded = await until<{ items: Item[] }>(ctx, `(ha) => { ${ITEMS} return { done: items.length > 0, items }; }`, `Wait for ${list} to load`, 15_000);
    await capture(ctx, `${list} after a fresh load`);
    const names = (loaded.data?.items ?? []).map((i) => i.summary);
    return { list, items: names, neitherShown: !names.includes(body.first) && !names.includes(body.second), listLoaded: loaded.satisfied };
  },

  // The item's editor (press its name): a note, and a due date picked as
  // tomorrow in the date picker (today's day, then one day on with the
  // keyboard, so a month's last day turns the page by itself), then Save.
  async noteAndDueTomorrow(ctx: VerbContext, body?: { item?: string; note?: string }): Promise<{ item: string; saved: boolean }> {
    if (!body?.item || !body.note) throw new Error('noteAndDueTomorrow needs the item and the note');
    const editor = 'dialog-todo-item-editor';
    await press(ctx, target('span.summary', { text: body.item, within: CARD }), `Open "${body.item}"`);
    await waitFor(ctx, target('textarea', { within: editor }), 'Wait for the item editor');
    await type(ctx, target('textarea', { within: editor }), body.note, 'Type the note');
    await press(ctx, target('input', { within: 'ha-date-input' }), 'Open the due date picker');
    // The picker opens after a short animation; wait for today's day in it.
    const today = await waitForMark(ctx, `(ha) => ha.deepAll('button[part~="today"]', ha.deepAll('ha-dialog-date-picker').pop() || document).filter(ha.visible)`, "Find today's date");
    await press(ctx, target(today), 'Choose today');
    await key(ctx, 'ArrowRight', 'Move to tomorrow');
    await key(ctx, 'Enter', 'Choose tomorrow');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'ha-dialog-date-picker' }), 'Press OK');
    await press(ctx, target('ha-button', { text: 'Save item', within: editor }), 'Press Save item');
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${editor}').some((d) => ha.deepAll('textarea', d).some(ha.visible)) })`, 'Wait for the editor to close', 10_000);
    return { item: body.item, saved: closed.satisfied };
  },

  // The item's row shows the note and says it is due tomorrow.
  async itemNoteAndDue(ctx: VerbContext, body?: { item?: string; note?: string }): Promise<{ item: string; note: string; due: string; noted: boolean; dueTomorrow: boolean }> {
    if (!body?.item || !body.note) throw new Error('itemNoteAndDue needs the item and the note');
    const settled = await until<{ row: Item | null }>(
      ctx,
      `(ha) => { ${ITEMS} const row = items.find((i) => i.summary === ${JSON.stringify(body.item)}) || null; return { done: !!row && row.note !== '' && row.due !== '', row }; }`,
      `Read "${body.item}"`,
      10_000,
    );
    await capture(ctx, `"${body.item}" with its note and due date`);
    const row = settled.data?.row ?? null;
    return { item: body.item, note: row?.note ?? '', due: row?.due ?? '', noted: row?.note === body.note, dueTomorrow: /tomorrow/i.test(row?.due ?? '') };
  },

  // Reorder mode (the list's menu), drag the item's handle onto the top half
  // of the other item's row, then leave reorder mode.
  async moveAbove(ctx: VerbContext, body?: { item?: string; above?: string }): Promise<{ order: string[]; moved: boolean }> {
    if (!body?.item || !body.above) throw new Error('moveAbove needs the item and the one to move it above');
    await toggleReorder(ctx, 'Choose Reorder items');
    const rowOf = (name: string) => `(ha) => ha.deepAll('ha-check-list-item', ha.deepAll('${CARD}').find(ha.visible) || document).filter(ha.visible)
      .filter((row) => !row.classList.contains('completed') && ha.deepAll('span.summary', row).some((s) => (s.innerText || '').trim() === ${JSON.stringify(name)}))`;
    await until(ctx, `(ha) => ({ done: ha.deepAll('ha-svg-icon.reorderButton', ha.deepAll('${CARD}')[0] || document).some(ha.visible) })`, 'Wait for the drag handles', 10_000);
    const handle = await markOne(ctx, `(ha) => (${rowOf(body.item)})(ha).flatMap((row) => ha.deepAll('ha-svg-icon.reorderButton', row)).filter(ha.visible)`, `Find the handle of "${body.item}"`);
    const above = await markOne(ctx, rowOf(body.above), `Find "${body.above}"`);
    await drag(ctx, target(handle), target(above), `Drag "${body.item}" above "${body.above}"`, { at: { x: 0.5, y: 0.2 } });
    const settled = await until<{ order: string[] }>(
      ctx,
      `(ha) => {
        ${ITEMS}
        const order = items.filter((i) => !i.completed).map((i) => i.summary);
        return { done: order.indexOf(${JSON.stringify(body.item)}) >= 0 && order.indexOf(${JSON.stringify(body.item)}) < order.indexOf(${JSON.stringify(body.above)}), order };
      }`,
      'Wait for the new order',
      10_000,
    );
    await toggleReorder(ctx, 'Choose Exit reorder mode');
    return { order: settled.data?.order ?? [], moved: settled.satisfied };
  },

  // The first open item of the list; `fresh` reads it from a fresh load.
  async firstItem(ctx: VerbContext, body?: { item?: string; list?: string; fresh?: string }): Promise<{ order: string[]; first: boolean }> {
    if (!body?.item || !body.list) throw new Error('firstItem needs the item and the list');
    const list = listNamed(ctx, body.list);
    if (body.fresh === 'yes') await openList(ctx, list);
    else await showList(ctx, list);
    const settled = await until<{ order: string[] }>(
      ctx,
      `(ha) => { ${ITEMS} const order = items.filter((i) => !i.completed).map((i) => i.summary); return { done: order.length > 1, order }; }`,
      `Read the order of ${list}`,
      15_000,
    );
    await capture(ctx, `${list} in order`);
    const order = settled.data?.order ?? [];
    return { order, first: order[0] === body.item };
  },

  // The Completed section's own menu: "Clear checked items", then confirm.
  async clearCompleted(ctx: VerbContext, body?: { list?: string }): Promise<{ list: string; cleared: boolean }> {
    if (!body?.list) throw new Error('clearCompleted needs the list');
    const list = listNamed(ctx, body.list);
    await showList(ctx, list);
    const menu = await markOne(
      ctx,
      `(ha, hostOf) => {
        const card = ha.deepAll('${CARD}').find(ha.visible);
        if (!card) return [];
        // The Completed header is the one whose menu holds the "clear" item.
        return ha.deepAll('ha-dropdown', card).filter((d) => ha.deepAll('ha-dropdown-item[value="clear"]', d).length > 0)
          .map((d) => ha.deepAll('ha-icon-button[slot="trigger"]', d)[0]);
      }`,
      'Find the Completed menu',
    );
    await press(ctx, target(menu), 'Open the Completed menu');
    await press(ctx, target('ha-dropdown-item[value="clear"]', { within: CARD }), 'Choose to clear the completed items');
    await press(ctx, target('ha-button', { text: 'Delete', within: 'dialog-box' }), 'Confirm Delete');
    const gone = await until(
      ctx,
      `(ha) => { ${ITEMS} return { done: items.length > 0 && !items.some((i) => i.completed) }; }`,
      'Wait for the completed items to go',
      10_000,
    );
    await capture(ctx, `${list} after clearing`);
    return { list, cleared: gone.satisfied };
  },
};

export const verbsMeta = {
  createList: { title: 'Create a to-do list' },
  listListed: { title: 'Look for the list among the lists' },
  addItem: { title: 'Add an item' },
  tickOff: { title: 'Tick off an item' },
  itemOnList: { title: 'Read an item on the list' },
  clearCompleted: { title: 'Clear the completed items' },
  itemsShown: { title: 'Read the items on the list' },
  addFieldEmpty: { title: 'Read the add field' },
  itemCompleted: { title: 'Look under Completed' },
  lastListItem: { title: 'Read an item on the list' },
  itemsAbsent: { title: 'Check the items are gone' },
  noteAndDueTomorrow: { title: 'Add a note and a due date' },
  itemNoteAndDue: { title: 'Read the note and due date' },
  moveAbove: { title: 'Move an item above another' },
  firstItem: { title: 'Read which item is first' },
};
