import type { VerbContext } from '@sageox/attest';

import { addDashboard, openDashboard, setDashboardYaml } from './dashboards.js';
import { goto, observe, press, read, target, until, waitFor } from './home.js';

// Using a dashboard day to day: control a device from its card, and see the
// card follow when something else changes it.

/**
 * How the dashboard's light card draws its light: the round button is styled
 * on (`state-on`, lit bulb) or off (bulb with a slash); the card shows no
 * "Off" text. The dashboards these scenarios make hold one light card.
 */
const LIGHT_CARD_LOOK = `(ha) => {
  const buttons = ha.deepAll('hui-light-card').flatMap((c) => ha.deepAll('ha-icon-button.light-button', c)).filter(ha.visible);
  const icon = buttons[0] ? ha.deepAll('ha-state-icon', buttons[0])[0] : null;
  return { cards: buttons.length, on: buttons.length === 1 && buttons[0].classList.contains('state-on'), icon: icon ? String(icon.icon || '') : '' };
}`;

const SECURITY_LOCKS: Record<string, string> = { 'Openable Lock': 'lock.openable_lock' };

/** The lock's state as Home Assistant reports it. */
async function lockState(ctx: VerbContext, lock: string): Promise<string | null> {
  const seen = await observe<{ state: string | null }>(
    ctx,
    '/api/states',
    `(states) => { const s = states.find((x) => x.attributes.friendly_name === ${JSON.stringify(lock)}); return { done: true, state: s ? s.state : null }; }`,
    `Read ${lock} in Home Assistant`,
  );
  return seen.data?.state ?? null;
}

/**
 * The lock's details from its tile on the Security page. The tile card is the
 * handle: the page's Activity card also names the lock in its entries.
 */
async function openLockDetails(ctx: VerbContext, lock: string): Promise<void> {
  await goto(ctx, '/security', 'Open the Security dashboard');
  const tile = target('hui-tile-card', { text: lock });
  await waitFor(ctx, tile, `Wait for ${lock}`, 20_000);
  await press(ctx, tile, `Open ${lock}`);
  await waitFor(ctx, target('ha-control-switch', { within: 'more-info-lock' }), `Wait for the ${lock} controls`);
}

// Views of the navigation scenario and the tile each one holds, so a view
// is recognized by its card.
const VIEW_CARDS: Record<string, { entity: string; name: string }> = {
  Downstairs: { entity: 'light.kitchen_lights', name: 'Kitchen Lights' },
  Upstairs: { entity: 'light.bed_light', name: 'Bed Light' },
  'Kitchen details': { entity: 'light.ceiling_lights', name: 'Ceiling Lights' },
};

function slug(view: string): string {
  return view.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

function viewCard(view: string): { entity: string; name: string } {
  const card = VIEW_CARDS[view];
  if (!card) throw new Error(`No view "${view}" is known; known: ${Object.keys(VIEW_CARDS).join(', ')}`);
  return card;
}

// Page-side: the tiles the showing view draws, and where the page is.
const SHOWING = `(ha) => {
  const view = ha.deepAll('hui-sections-view, hui-masonry-view').find(ha.visible);
  const tiles = view ? ha.deepAll('hui-tile-card', view).filter(ha.visible).map((t) => {
    const i = ha.deepAll('ha-tile-info', t)[0];
    const s = i && i.querySelector('[slot="primary"]');
    return String((i && i.primary) || (s && s.innerText) || '').trim();
  }) : [];
  return { tiles, path: location.pathname };
}`;

async function showsView(ctx: VerbContext, view: string, timeoutMs = 15_000): Promise<{ shown: boolean; path: string; tiles: string[] }> {
  const want = viewCard(view);
  const seen = await until<{ path: string; tiles: string[] }>(
    ctx,
    `(ha) => { const s = (${SHOWING})(ha); return { ...s, done: s.path.endsWith('/${slug(view)}') && s.tiles.includes(${JSON.stringify(want.name)}) }; }`,
    `Wait for the view ${view}`,
    timeoutMs,
  );
  return { shown: seen.satisfied, path: seen.data?.path ?? '', tiles: seen.data?.tiles ?? [] };
}

async function pressViewTab(ctx: VerbContext, view: string): Promise<void> {
  await press(ctx, target('ha-tab-group-tab', { text: view, within: 'hui-root' }), `Open the view ${view}`, 15_000);
}

export const verbs = {
  async ensureLocked(ctx: VerbContext, body?: { lock?: string }): Promise<{ lock: string; locked: boolean }> {
    const lock = String(body?.lock);
    if ((await lockState(ctx, lock)) !== 'locked') {
      await openLockDetails(ctx, lock);
      await press(ctx, target('ha-control-switch', { within: 'more-info-lock' }), `Lock ${lock}`);
    }
    const locked = await observe(ctx, '/api/states', `(states) => { const s = states.find((x) => x.attributes.friendly_name === ${JSON.stringify(lock)}); return { done: !!s && s.state === 'locked' }; }`, `Wait for ${lock} to lock`);
    return { lock, locked: locked.satisfied };
  },

  // "Open door" in the lock's details unlatches it; HA asks to press again
  // to confirm.
  async openDoor(ctx: VerbContext, body?: { lock?: string }): Promise<{ lock: string; open: boolean }> {
    const lock = String(body?.lock);
    await openLockDetails(ctx, lock);
    const button = target('.open-button', { within: 'more-info-lock' });
    await press(ctx, button, `Open ${lock}`);
    const asked = await until(ctx, `(ha) => ({ done: ha.deepAll('more-info-lock').some((m) => ha.deepAll('.open-button', m).some((b) => ha.visible(b) && /really|confirm/i.test(ha.text(b)))) })`, 'Wait for HA to ask to confirm', 3_000);
    if (asked.satisfied) await press(ctx, button, 'Confirm opening');
    const open = await observe(ctx, '/api/states', `(states) => { const s = states.find((x) => x.attributes.friendly_name === ${JSON.stringify(lock)}); return { done: !!s && s.state === 'open' }; }`, `Wait for ${lock} to open`);
    await press(ctx, target('button[aria-label="Close"]', { within: 'ha-more-info-dialog' }), 'Close the details');
    return { lock, open: open.satisfied };
  },

  // Cards shown per person and per moment: each card is a note whose text is
  // its name; visibility conditions decide who sees it and when.
  async dashboardWithVisibility(ctx: VerbContext, body?: { title?: string; casey?: string; jordan?: string; door?: string; lock?: string }): Promise<{ title: string; path: string; ready: boolean }> {
    if (!body?.title || !body.casey || !body.jordan || !body.door || !body.lock) throw new Error('dashboardWithVisibility needs the dashboard, the three cards and the lock');
    const entity = SECURITY_LOCKS[body.lock];
    if (!entity) throw new Error(`No lock is known by the name "${body.lock}"`);
    // Visibility by person needs the user's id; each person entity carries it.
    const people = await observe<{ ids: Record<string, string> }>(
      ctx,
      '/api/states',
      `(states) => { const ids = {}; for (const s of states) if (s.entity_id.startsWith('person.') && s.attributes.user_id) ids[s.attributes.friendly_name] = s.attributes.user_id; return { done: true, ids }; }`,
      'Read who the household members are',
    );
    const ids = people.data?.ids ?? {};
    const casey = ids['Casey Example'];
    const jordan = ids['Jordan Example'];
    if (!casey || !jordan) throw new Error(`The household has no user for Casey or Jordan (found ${Object.keys(ids).join(', ')})`);
    const note = (text: string, condition: string[]) => [`          - type: markdown`, `            content: ${text}`, `            visibility:`, ...condition.map((l) => `              ${l}`)];
    const yaml = [
      'views:',
      '  - title: Family',
      '    path: family',
      '    type: sections',
      '    sections:',
      '      - type: grid',
      '        cards:',
      ...note(body.casey, ['- condition: user', '  users:', `    - ${casey}`]),
      ...note(body.jordan, ['- condition: user', '  users:', `    - ${jordan}`]),
      ...note(body.door, ['- condition: state', `  entity: ${entity}`, '  state: open']),
      '',
    ].join('\n');
    const { title, path } = await addDashboard(ctx, body.title, 'New dashboard from scratch');
    await setDashboardYaml(ctx, body.title, yaml);
    return { title, path, ready: true };
  },

  // Reads in place; a card that should appear is waited for, live.
  async noteShown(ctx: VerbContext, body?: { card?: string; expect?: boolean }): Promise<{ card: string; shown: boolean }> {
    const card = String(body?.card);
    const wantShown = body?.expect !== false;
    const seen = await until<{ shown: boolean }>(
      ctx,
      `(ha) => {
        const shown = ha.deepAll('hui-markdown-card').flatMap((c) => ha.deepAll('ha-card', c)).filter(ha.visible).some((c) => (c.innerText || '').includes(${JSON.stringify(card)})
          || ha.deepAll('*', c).some((el) => ha.visible(el) && ha.text(el) === ${JSON.stringify(card)}));
        return { done: shown === ${wantShown}, shown };
      }`,
      `Look for the card ${card}`,
      wantShown ? 15_000 : 3_000,
    );
    await waitFor(ctx, target('hui-root'), 'The dashboard');
    return { card, shown: seen.data?.shown === true };
  },

  // --- Views and subviews -------------------------------------------------------

  // Two views, each with a tile, and a subview reached from a button on the
  // second view (subviews have no tab of their own).
  async dashboardWithViewsAndSubview(ctx: VerbContext, body?: { title?: string; first?: string; second?: string; subview?: string }): Promise<{ title: string; ready: boolean }> {
    const { first, second, subview } = body ?? {};
    if (!body?.title || !first || !second || !subview) throw new Error('dashboardWithViewsAndSubview needs the dashboard, two views and the subview');
    const { title, path } = await addDashboard(ctx, body.title, 'New dashboard from scratch');
    const view = (name: string, extra: string[] = [], isSubview = false) => [
      `  - title: ${name}`,
      `    path: ${slug(name)}`,
      ...(isSubview ? ['    subview: true'] : []),
      '    type: sections',
      '    sections:',
      '      - type: grid',
      '        cards:',
      '          - type: tile',
      `            entity: ${viewCard(name).entity}`,
      ...extra,
    ];
    const button = ['          - type: button', `            name: ${subview}`, '            icon: mdi:stove', '            tap_action:', '              action: navigate', `              navigation_path: ${path}/${slug(subview)}`];
    const yaml = ['views:', ...view(first), ...view(second, button), ...view(subview, [], true), ''].join('\n');
    await setDashboardYaml(ctx, body.title, yaml);
    return { title, ready: true };
  },

  async openView(ctx: VerbContext, body?: { title?: string; view?: string }): Promise<{ view: string; shown: boolean }> {
    const { title, view } = body ?? {};
    if (!title || !view) throw new Error('openView needs the dashboard and the view');
    await openDashboard(ctx, title);
    await pressViewTab(ctx, view);
    return { view, shown: (await showsView(ctx, view)).shown };
  },

  async viewShown(ctx: VerbContext, body?: { view?: string }): Promise<{ view: string; shown: boolean; path: string; tiles: string[] }> {
    const view = String(body?.view);
    const seen = await showsView(ctx, view);
    await waitFor(ctx, target('hui-root'), `The view ${view}`);
    return { view, ...seen };
  },

  async openSubview(ctx: VerbContext, body?: { subview?: string }): Promise<{ subview: string; shown: boolean }> {
    const subview = String(body?.subview);
    await press(ctx, target('ha-card', { text: subview, within: 'hui-button-card' }), `Open ${subview}`);
    return { subview, shown: (await showsView(ctx, subview)).shown };
  },

  // A subview's toolbar has a back arrow instead of the view tabs.
  async goBack(ctx: VerbContext): Promise<{ pressed: boolean }> {
    await press(ctx, target('ha-icon-button-arrow-prev', { within: 'hui-root' }), 'Press the back arrow');
    return { pressed: true };
  },

  // Press each view's tab in turn and see its cards: the views stay reachable
  // on the screen as it is now.
  async movesBetweenViews(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ first: boolean; second: boolean; width: number; narrow: boolean }> {
    const { first, second } = body ?? {};
    if (!first || !second) throw new Error('movesBetweenViews needs two views');
    await pressViewTab(ctx, first);
    const a = await showsView(ctx, first);
    await pressViewTab(ctx, second);
    const b = await showsView(ctx, second);
    const { width } = await read<{ width: number }>(ctx, `() => ({ width: innerWidth })`, 'Read the screen width');
    // HA switches to its narrow layout at 870 px wide and below.
    return { first: a.shown, second: b.shown, width, narrow: width <= 870 };
  },

  async toggleLightCard(ctx: VerbContext, body?: { light?: string }): Promise<{ light: string; pressed: boolean }> {
    const light = body?.light;
    if (!light) throw new Error('toggleLightCard needs the light');
    // The round button in the middle of the light card switches it.
    const button = target('ha-icon-button.light-button', { within: 'hui-light-card' });
    await waitFor(ctx, button, `Wait for the ${light} card`, 20_000);
    await press(ctx, button, `Press the ${light} card's button`);
    return { light, pressed: true };
  },

  // From another screen (another person's phone): the Lights page, the
  // light's own switch.
  async switchOffElsewhere(ctx: VerbContext, body?: { light?: string }): Promise<{ light: string; off: boolean }> {
    const light = body?.light;
    if (!light) throw new Error('switchOffElsewhere needs the light');
    await goto(ctx, '/light', 'Open the Lights page');
    await waitFor(ctx, target('ha-card', { text: light }), `Wait for ${light}`, 20_000);
    await press(ctx, target(`[aria-label="Toggle ${light}"]`), `Switch ${light} off`);
    await waitFor(ctx, target('ha-card', { text: light, textIncludes: `${light} Off` }), `Wait for ${light} to show Off`);
    return { light, off: true };
  },

  // Reads in place: the dashboard is not reloaded.
  async lightCardShowsOff(ctx: VerbContext, body?: { light?: string }): Promise<{ light: string; off: boolean; cards: number }> {
    const light = String(body?.light);
    const seen = await until<{ cards: number; on: boolean }>(
      ctx,
      `(ha) => { const look = (${LIGHT_CARD_LOOK})(ha); return { ...look, done: look.cards === 1 && !look.on }; }`,
      `Wait for the ${light} card to show off`,
      15_000,
    );
    await waitFor(ctx, target('hui-light-card'), `The ${light} card`);
    return { light, off: seen.satisfied, cards: seen.data?.cards ?? 0 };
  },
};

export const verbsMeta = {
  dashboardWithViewsAndSubview: { title: 'Make a dashboard with two views and a subview' },
  openView: { title: 'Open a view' },
  viewShown: { title: 'Check which view is showing' },
  openSubview: { title: 'Open a subview' },
  goBack: { title: 'Go back from a subview' },
  movesBetweenViews: { title: 'Move between two views' },
  ensureLocked: { title: 'Make sure the lock is locked' },
  openDoor: { title: 'Open the door' },
  dashboardWithVisibility: { title: 'Make a dashboard with cards for some people and moments' },
  noteShown: { title: 'Look for a card' },
  toggleLightCard: { title: "Press the light card's button" },
  switchOffElsewhere: { title: 'Switch the light off from another screen' },
  lightCardShowsOff: { title: 'Read the light card without reloading' },
};
