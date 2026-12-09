import { randomBytes } from 'node:crypto';

import type { VerbContext } from '@sageox/attest';

import type { HaTarget, HaUiAction } from '../../../executors/ha-ui.js';
import { capture, goto, observe, press, read, target, type, until, waitFor, waitForPath } from './home.js';

// Settings itself (/config/dashboard): the repairs and updates waiting at the
// top, and the search that finds any page, entity, device or area. Also the
// small helpers the other settings modules of this area share (they import
// them from here: only a module that exports verbs is bundled).

const DASHBOARD = 'ha-config-dashboard';
// The search dialog the magnifier in Settings' top bar opens (the same one
// the keyboard shortcut opens).
const QUICK_BAR = 'ha-quick-bar';
// The repair dialog's subtitle: "<severity> · Reported by <integration>".
const REPAIR_SUBTITLE = 'dialog-repairs-issue-subtitle';

// The frontend is usable: connected to a running HA, a user known, the shell drawn.
const USABLE = `(ha) => {
  const root = document.querySelector('home-assistant');
  const hass = root ? root.hass : undefined;
  const ready = !!(hass && hass.connected && hass.config && hass.config.state === 'RUNNING' && hass.user);
  const init = ha.deepAll('ha-init-page')[0];
  const retry = !!init && ha.deepAll('ha-button', init).filter(ha.visible).some((b) => ha.text(b) === 'Retry now');
  return { done: ready && ha.deepAll('home-assistant-main').some(ha.visible), retry };
}`;

/**
 * Open a page and wait until Home Assistant's frontend is connected and drawn.
 * On a host busy with other instances the websocket sometimes fails to open
 * and HA shows "Unable to connect to Home Assistant. Retrying in N seconds";
 * a person presses "Retry now", and so does this.
 */
export async function openPage(ctx: VerbContext, path: string, label: string): Promise<void> {
  await goto(ctx, path, label);
  let seen = await until<{ retry: boolean }>(ctx, USABLE, `Wait for ${label.replace(/^Open /, '')} to connect`, 20_000);
  if (!seen.satisfied && seen.data?.retry) {
    await press(ctx, target('ha-button', { text: 'Retry now', within: 'ha-init-page' }), 'Press Retry now');
    seen = await until<{ retry: boolean }>(ctx, USABLE, 'Wait for Home Assistant to connect', 60_000);
  }
  if (!seen.satisfied) throw new Error(`${label}: Home Assistant's frontend never connected`);
}

/** A short random tag: the `ready` instance is shared by concurrent scenarios. */
export function unique(name: string): string {
  return `${name} ${randomBytes(2).toString('hex')}`;
}

/** The body fields a verb cannot do without, typed as present. */
export function need<T extends Record<string, unknown>, K extends keyof T & string>(verb: string, body: T | undefined, ...keys: K[]): T & { [P in K]-?: NonNullable<T[P]> } {
  for (const key of keys) {
    if (body?.[key] === undefined || body[key] === null || body[key] === '') throw new Error(`${verb} needs ${keys.join(', ')}`);
  }
  return body as T & { [P in K]-?: NonNullable<T[P]> };
}

export function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`No ${what} recorded yet: an earlier step must create it`);
  return value;
}

/**
 * Wait for a target without failing the verb: whether it showed up, so a
 * verification can report what the screen showed instead of throwing.
 */
export async function appears(ctx: VerbContext, control: HaTarget, label: string, timeoutMs: number): Promise<boolean> {
  const action: HaUiAction = { executor: 'ha-ui', kind: 'wait', payload: { target: control, timeoutMs, label } };
  const outcome = await ctx.dispatch(action);
  if (outcome.status === 'completed') return true;
  // Only "never showed up" is an answer; a crashed page or a lost browser must
  // not pass for "not there".
  if (outcome.diagnostics?.some((diagnostic) => diagnostic.code === 'ha-ui.missing')) return false;
  throw new Error(`${label}: wait ${outcome.status} (${outcome.diagnostics?.[0]?.message ?? 'no detail'})`);
}

// The open search's results in order: each section title ("Navigate",
// "Entities", "Devices", "Areas", ...) followed by its rows. Rows of the
// virtualized list are positioned absolutely; aria-posinset is their order.
const RESULTS = `(ha) => {
  const bar = ha.deepAll('${QUICK_BAR}')[0];
  const rows = bar ? ha.deepAll('ha-list-item-option[aria-posinset], ha-section-title[aria-posinset]', bar).filter(ha.visible) : [];
  rows.sort((a, b) => Number(a.getAttribute('aria-posinset')) - Number(b.getAttribute('aria-posinset')));
  const sections = {};
  let current = '';
  for (const row of rows) {
    const text = ha.text(row).replace(/\\s+/g, ' ');
    if (row.tagName === 'HA-SECTION-TITLE') { current = text; sections[current] = sections[current] || []; }
    else (sections[current] = sections[current] || []).push(text);
  }
  return { done: rows.some((r) => r.tagName === 'HA-LIST-ITEM-OPTION'), sections };
}`;

type Sections = Record<string, string[]>;

async function readResults(ctx: VerbContext, label: string): Promise<Sections> {
  const seen = await until<{ done: boolean; sections: Sections }>(ctx, RESULTS, label, 10_000);
  return seen.data?.sections ?? {};
}

export const verbs = {
  // What makes Home Assistant raise its "The country has not been configured"
  // repair: no country in the core configuration (core_config
  // _raise_issue_if_no_country). Read from HA's own /api/config.
  async countryRepairExpected(ctx: VerbContext) {
    const seen = await observe<{ country: string | null }>(ctx, '/api/config', '(c) => ({ done: c.country === null, country: c.country ?? null })', 'Read whether the home has a country');
    return { countryUnset: seen.satisfied, country: seen.data?.country ?? null };
  },

  // The repairs card at the top of Settings, read in place.
  async repairWaiting(ctx: VerbContext, body?: { title?: string }) {
    const { title } = need('repairWaiting', body, 'title');
    const row = target('ha-list-item-button', { textIncludes: title, within: 'ha-config-repairs' });
    const listed = await appears(ctx, row, `Look for the repair "${title}" in Settings`, 10_000);
    const where = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Note the page');
    await capture(ctx, 'Settings with what needs attention');
    return { title, listed, onSettings: where.path === '/config/dashboard' };
  },

  async openRepair(ctx: VerbContext, body?: { title?: string }) {
    const { title } = need('openRepair', body, 'title');
    await press(ctx, target('ha-list-item-button', { textIncludes: title, within: 'ha-config-repairs' }), `Open the repair "${title}"`);
    const opened = await appears(ctx, target(REPAIR_SUBTITLE), 'Wait for the repair to open', 10_000);
    await capture(ctx, `The repair "${title}"`);
    return { title, opened };
  },

  async repairReportedBy(ctx: VerbContext, body?: { integration?: string }) {
    const { integration } = need('repairReportedBy', body, 'integration');
    const shown = await appears(ctx, target(REPAIR_SUBTITLE, { textIncludes: `Reported by ${integration}` }), `Look for "Reported by ${integration}"`, 10_000);
    const subtitle = await read<{ text: string }>(ctx, `(ha) => ({ text: ha.deepAll('${REPAIR_SUBTITLE}').filter(ha.visible).map(ha.text).join(' | ') })`, 'Read who reported the repair');
    await capture(ctx, 'Who reported the repair');
    return { integration, shown, subtitle: subtitle.text };
  },

  // Settings > the magnifier in the top bar, then type: the same search the
  // keyboard shortcut opens anywhere in Home Assistant.
  async searchFromSettings(ctx: VerbContext, body?: { query?: string }) {
    const { query } = need('searchFromSettings', body, 'query');
    await openPage(ctx, '/config/dashboard', 'Open Settings');
    const magnifier = target('ha-icon-button#button-quick-bar', { within: DASHBOARD });
    await waitFor(ctx, magnifier, 'Wait for the Settings search');
    await press(ctx, magnifier, 'Open the search');
    const box = target('input', { within: QUICK_BAR });
    await waitFor(ctx, box, 'Wait for the search box');
    await type(ctx, box, query, `Search for "${query}"`);
    ctx.state.set('settingsSearch', query);
    const sections = await readResults(ctx, 'Wait for the results');
    await capture(ctx, `Results for "${query}"`);
    return { query, sections: Object.keys(sections) };
  },

  // One page offered under "Navigate", by its name.
  async pageInResults(ctx: VerbContext, body?: { page?: string }) {
    const { page } = need('pageInResults', body, 'page');
    const sections = await readResults(ctx, 'Read the results');
    const pages = sections.Navigate ?? [];
    return { page, offered: pages.some((row) => row.split(' Navigate')[0].trim() === page), pages };
  },

  async openPageFromResults(ctx: VerbContext, body?: { page?: string; path?: string }) {
    const { page, path } = need('openPageFromResults', body, 'page', 'path');
    await press(ctx, target('ha-list-item-option', { textIncludes: `${page} Navigate`, within: QUICK_BAR }), `Open "${page}" from the results`);
    const arrived = await waitForPath(ctx, `${path}$`, `Wait for the ${page} page`, 10_000);
    return { page, arrived };
  },

  // Which kinds of thing the search matched: each kind is its own section.
  async kindsInResults(ctx: VerbContext) {
    const query = remembered(ctx, 'settingsSearch', 'search');
    const sections = await readResults(ctx, 'Read the results');
    const matching = (kind: string) => (sections[kind] ?? []).filter((row) => row.toLowerCase().includes(query.toLowerCase())).length;
    await capture(ctx, `What "${query}" found`);
    return { query, entities: matching('Entities') > 0, devices: matching('Devices') > 0, areas: matching('Areas') > 0, sections };
  },

  // A Settings page drawn at its own address: `landmark` is the component HA
  // renders for it (frontend router `tag:`).
  async pageShown(ctx: VerbContext, body?: { page?: string; path?: string; landmark?: string }) {
    const { page, path, landmark } = need('pageShown', body, 'page', 'path', 'landmark');
    const seen = await until<{ path: string }>(ctx, `(ha) => ({ done: location.pathname === ${JSON.stringify(path)} && ha.deepAll(${JSON.stringify(landmark)}).some(ha.visible), path: location.pathname })`, `Wait for the ${page} page`, 10_000);
    await capture(ctx, `The ${page} page`);
    return { page, shown: seen.satisfied, path: seen.data?.path ?? null };
  },
};

export const verbsMeta = {
  pageShown: { title: 'Check which Settings page is showing' },
  countryRepairExpected: { title: 'Check the home has no country yet' },
  repairWaiting: { title: 'Look for a repair at the top of Settings' },
  openRepair: { title: 'Open a repair from Settings' },
  repairReportedBy: { title: 'Read who reported the repair' },
  searchFromSettings: { title: 'Search from Settings' },
  pageInResults: { title: 'Look for a page in the search results' },
  openPageFromResults: { title: 'Open a page from the search results' },
  kindsInResults: { title: 'Read what kinds of thing the search found' },
};
