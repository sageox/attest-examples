import type { VerbContext } from '@sageox/attest';

import { dialogsSettled, shownName, sidebarItems } from './dashboards.js';
import { drag, goto, press, target, until, waitFor } from './home.js';

// The sidebar: what each person sees there, in what order. Names a scenario
// created (a dashboard "Tools") are looked up as this run's tagged copy.

const EDITOR = 'dialog-edit-sidebar';

/**
 * Profile > Appearance > "Change the order and hide items from the sidebar":
 * Edit opens the sidebar editor. The order and hidden items are kept with the
 * account, on every device.
 */
async function openSidebarEditor(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/profile/preferences', 'Open Profile > Appearance');
  await press(ctx, target('ha-button', { text: 'Edit', within: 'ha-profile-section-preferences' }), 'Edit the sidebar', 15_000);
  await waitFor(ctx, target('ha-list-item-button', { within: EDITOR }), 'Wait for the sidebar editor');
}

async function saveSidebar(ctx: VerbContext): Promise<boolean> {
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: EDITOR }), 'Save the sidebar');
  const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${EDITOR}').flatMap((d) => ha.deepAll('ha-button', d)).some(ha.visible) })`, 'Wait for the sidebar editor to close', 10_000);
  await dialogsSettled(ctx);
  return closed.satisfied;
}

/** A row of the sidebar editor, by the name it shows. */
function editorRow(name: string) {
  return target('ha-list-item-button.draggable', { text: name, within: EDITOR });
}

/**
 * The drag grip of one row. Every row has one, and CSS cannot pick a row by
 * its name, so the row gets a marker first.
 */
async function gripOf(ctx: VerbContext, name: string) {
  const marker = Math.random().toString(16).slice(2, 8);
  const found = await until(
    ctx,
    `(ha) => {
      const rows = ha.deepAll('ha-list-item-button.draggable', ha.deepAll('${EDITOR}')[0] || document).filter(ha.visible)
        .filter((r) => ((ha.deepAll('[slot="headline"]', r)[0] || r).innerText || '').split('\\n')[0].trim() === ${JSON.stringify(name)});
      if (rows.length === 1) rows[0].setAttribute('data-attest-row', '${marker}');
      return { done: rows.length === 1 };
    }`,
    `Find the "${name}" row`,
    10_000,
  );
  if (!found.satisfied) throw new Error(`The sidebar editor has no single "${name}" row`);
  return target('ha-svg-icon.handle', { within: `ha-list-item-button[data-attest-row="${marker}"]` });
}

function above(items: string[], item: string, other: string): boolean {
  const a = items.indexOf(item);
  const b = items.indexOf(other);
  return a >= 0 && b >= 0 && a < b;
}

export const verbs = {
  async shows(ctx: VerbContext, body?: { names?: string[]; fresh?: boolean }): Promise<{ items: string[]; shown: string[]; missing: string[]; allShown: boolean; noneShown: boolean }> {
    const names = (body?.names ?? []).filter(Boolean).map((n) => shownName(ctx, n));
    if (names.length === 0) throw new Error('shows needs at least one sidebar name');
    // A fresh load: the sidebar is built when the frontend connects, so a
    // change made elsewhere (another person, a restart) shows after a load.
    if (body?.fresh !== false) await goto(ctx, '/home', 'Open Home Assistant');
    const items = await sidebarItems(ctx);
    const shown = names.filter((n) => items.includes(n));
    return { items, shown, missing: names.filter((n) => !items.includes(n)), allShown: shown.length === names.length, noneShown: shown.length === 0 };
  },

  // In the sidebar editor, drag the item by its grip onto the upper half of
  // the other: the list puts it in front of the row it is let go over.
  async moveAbove(ctx: VerbContext, body?: { item?: string; other?: string }): Promise<{ item: string; other: string; above: boolean; saved: boolean }> {
    const { item, other } = body ?? {};
    if (!item || !other) throw new Error('moveAbove needs the item to move and the item to put it above');
    await openSidebarEditor(ctx);
    await drag(ctx, await gripOf(ctx, item), editorRow(other), `Drag "${item}" above "${other}"`, { at: { x: 0.5, y: 0.2 } });
    const order = await until<{ items: string[] }>(
      ctx,
      `(ha) => {
        const items = ha.deepAll('ha-list-item-button', ha.deepAll('${EDITOR}')[0] || document).filter(ha.visible).map((i) => ((ha.deepAll('[slot="headline"]', i)[0] || i).innerText || '').split('\\n')[0].trim());
        const a = items.indexOf(${JSON.stringify(item)});
        const b = items.indexOf(${JSON.stringify(other)});
        return { done: a >= 0 && b >= 0 && a < b, items };
      }`,
      `Wait for "${item}" to sit above "${other}"`,
      5_000,
    );
    const saved = await saveSidebar(ctx);
    return { item, other, above: order.satisfied, saved };
  },

  async hideItem(ctx: VerbContext, body?: { item?: string }): Promise<{ item: string; saved: boolean }> {
    const item = body?.item;
    if (!item) throw new Error('hideItem needs the sidebar item');
    await openSidebarEditor(ctx);
    await press(ctx, target(`button[aria-label="Hide ${item}"]`, { within: EDITOR }), `Hide "${item}"`);
    return { item, saved: await saveSidebar(ctx) };
  },

  // A fresh load unless `fresh` is false: then the page as it is, to follow
  // a reload the scenario just made.
  async itemAbove(ctx: VerbContext, body?: { item?: string; other?: string; fresh?: boolean }): Promise<{ items: string[]; above: boolean }> {
    const { item, other } = body ?? {};
    if (!item || !other) throw new Error('itemAbove needs the two sidebar items');
    if (body?.fresh !== false) await goto(ctx, '/home', 'Open Home Assistant');
    const items = await sidebarItems(ctx);
    return { items, above: above(items, item, other) };
  },

  async itemHidden(ctx: VerbContext, body?: { item?: string }): Promise<{ items: string[]; hidden: boolean }> {
    const item = body?.item;
    if (!item) throw new Error('itemHidden needs the sidebar item');
    const items = await sidebarItems(ctx);
    return { items, hidden: !items.includes(item) };
  },

  // The editor's menu: "Reset to defaults". HA may ask first; it keeps the
  // reset at once, leaving Save with nothing to save, so the editor is then
  // closed. The next step reads the sidebar to see the reset took.
  async resetSidebar(ctx: VerbContext): Promise<{ reset: boolean }> {
    await openSidebarEditor(ctx);
    await press(ctx, target('ha-icon-button[slot="trigger"]', { within: EDITOR }), 'Open the sidebar editor menu');
    await press(ctx, target('ha-dropdown-item', { text: 'Reset to defaults' }), 'Choose Reset to defaults');
    const asked = await until(ctx, `(ha) => ({ done: ha.deepAll('dialog-box').flatMap((d) => ha.deepAll('ha-button[slot="primaryAction"]', d)).some(ha.visible) })`, 'Check whether HA asks to confirm', 2_000);
    if (asked.satisfied) await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Confirm the reset');
    // Either the editor closes by itself (the reset is kept at once) or
    // Save lights up for it.
    const after = await until<{ open: boolean; saveEnabled: boolean }>(
      ctx,
      `(ha) => {
        const buttons = ha.deepAll('${EDITOR}').flatMap((d) => ha.deepAll('ha-button[slot="primaryAction"]', d)).filter(ha.visible);
        const saveEnabled = buttons.some((b) => !ha.disabled(b));
        return { done: buttons.length === 0 || saveEnabled, open: buttons.length > 0, saveEnabled };
      }`,
      'Wait for the reset to take',
      5_000,
    );
    if (after.data?.saveEnabled) return { reset: await saveSidebar(ctx) };
    if (after.data?.open) await press(ctx, target('button[aria-label="Close"]', { within: EDITOR }), 'Close the sidebar editor');
    await dialogsSettled(ctx);
    return { reset: true };
  },
};

export const verbsMeta = {
  shows: { title: 'Read the sidebar' },
  moveAbove: { title: 'Move a sidebar item above another' },
  hideItem: { title: 'Hide a sidebar item' },
  itemAbove: { title: 'Read the order of the sidebar' },
  itemHidden: { title: 'Check a sidebar item is hidden' },
  resetSidebar: { title: 'Put the sidebar back to its defaults' },
};
