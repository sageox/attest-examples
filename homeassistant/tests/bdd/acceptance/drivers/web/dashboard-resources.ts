import type { VerbContext } from '@sageox/attest';

import { addDashboard, chooseCardType, dashboardNamed, dialogsSettled, openDashboard, setDashboardYaml, startEditing, stopEditing } from './dashboards.js';
import { goto, press, read, target, type, until, waitFor, waitForPath } from './home.js';

// Settings > Dashboards > Resources: the JavaScript a dashboard loads for a
// custom card someone installed by hand, and that card on a dashboard.
//
// The card is our own synthetic file, ha/config/ready/www/attest-clock-card.js,
// which ha/compose.yaml copies into every `ready` instance's www folder (served
// at /local/). It is user content, the way a person copies a card into their
// config folder; Home Assistant itself is unchanged.

const RESOURCES_PAGE = 'ha-config-lovelace-resources';
const RESOURCE_DIALOG = 'dialog-lovelace-resource-detail';
const CARD_DIALOG = 'hui-dialog-edit-card';

// Custom cards a step names, by the name the card picker shows.
const CARDS: Record<string, { file: string; tag: string }> = {
  'Clock card': { file: 'attest-clock-card.js', tag: 'attest-clock-card' },
};
// Demo lights a step names. Entity ids stay in the driver.
const LIGHTS: Record<string, string> = { 'Kitchen Lights': 'light.kitchen_lights' };

function card(name: string | undefined): { name: string; file: string; tag: string } {
  const found = name ? CARDS[name] : undefined;
  if (!name || !found) throw new Error(`No custom card is known by the name "${String(name)}"; known: ${Object.keys(CARDS).join(', ')}`);
  return { name, ...found };
}

/**
 * The resource this scenario added for the card. Each run adds its own, with
 * a ?v= tag (the cache-busting suffix people add by hand too), so a run never
 * mistakes another run's leftover for its own.
 */
function resourceUrl(ctx: VerbContext, name: string): string {
  const url = ctx.state.get(`resource:${name}`);
  if (typeof url !== 'string') throw new Error(`No resource for "${name}" was added in this scenario: an earlier step must add it`);
  return url;
}

// Page-side: the resource list as drawn, one URL per row.
const RESOURCE_ROWS = `(ha) => {
  const page = ha.deepAll('${RESOURCES_PAGE}').find(ha.visible);
  const rows = page ? ha.deepAll('div.mdc-data-table__row', page).filter(ha.visible) : [];
  // An empty list draws one row saying so; it holds no URL.
  return { page: !!page, urls: rows.map((r) => (r.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean)[0] || '').filter((u) => u.includes('/')) };
}`;

/** Settings > Dashboards > the menu > Resources, as a person gets there. */
async function openResources(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/config/lovelace/dashboards', 'Open Settings > Dashboards');
  await press(ctx, target('ha-dropdown[slot="toolbar-icon"] > ha-icon-button[slot="trigger"]', { within: 'ha-config-lovelace-dashboards' }), 'Open the menu', 20_000);
  await press(ctx, target('ha-dropdown-item', { text: 'Resources', within: 'ha-config-lovelace-dashboards' }), 'Choose Resources');
  if (!(await waitForPath(ctx, '/config/lovelace/resources$', 'Wait for Resources', 15_000))) throw new Error('Choosing Resources did not open the list of resources');
  await waitFor(ctx, target('ha-button', { text: 'Add resource', within: RESOURCES_PAGE }), 'The list of resources', 15_000);
}

async function listedUrls(ctx: VerbContext): Promise<string[]> {
  const { urls } = await read<{ urls: string[] }>(ctx, RESOURCE_ROWS, 'Read the list of resources');
  return urls;
}

/** Add resource: the URL, JavaScript module (a ?v= suffix hides the .js the dialog guesses from), Create. */
async function addResource(ctx: VerbContext, name: string, file: string): Promise<{ url: string; listed: boolean }> {
  const url = `/local/${file}?v=${Math.random().toString(16).slice(2, 8)}`;
  ctx.state.set(`resource:${name}`, url);
  await openResources(ctx);
  await press(ctx, target('ha-button', { text: 'Add resource', within: RESOURCES_PAGE }), 'Press Add resource');
  const urlField = target('input', { within: 'ha-selector-text' });
  await waitFor(ctx, urlField, 'Wait for the new resource form');
  await type(ctx, urlField, url, `Enter ${url}`);
  await press(ctx, target('ha-radio-option', { text: 'JavaScript module', within: RESOURCE_DIALOG }), 'Choose JavaScript module');
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: RESOURCE_DIALOG }), 'Press Create');
  await until(ctx, `(ha) => ({ done: !ha.deepAll('${RESOURCE_DIALOG}').flatMap((d) => ha.deepAll('ha-button', d)).some(ha.visible) })`, 'Wait for the form to close', 10_000);
  await dialogsSettled(ctx);
  const listed = await until(ctx, `(ha) => ({ done: (${RESOURCE_ROWS})(ha).urls.includes(${JSON.stringify(url)}) })`, `Wait for ${url} in the list`, 10_000);
  return { url, listed: listed.satisfied };
}

/**
 * Delete one resource from the list: its row's delete button, confirm, then
 * "Not now" to the offer to refresh (the next page a step opens loads afresh).
 */
async function deleteResource(ctx: VerbContext, url: string): Promise<boolean> {
  const marker = Math.random().toString(16).slice(2, 8);
  // The delete buttons all look alike; mark the one on this URL's row.
  const found = await until(
    ctx,
    `(ha) => {
      const page = ha.deepAll('${RESOURCES_PAGE}').find(ha.visible);
      const row = page ? ha.deepAll('div.mdc-data-table__row', page).filter(ha.visible).find((r) => ((r.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean)[0] || '') === ${JSON.stringify(url)}) : null;
      const button = row ? ha.deepAll('ha-icon-button', row).find(ha.visible) : null;
      if (button) button.setAttribute('data-attest-delete', '${marker}');
      return { done: !!button };
    }`,
    `Find the row of ${url}`,
    10_000,
  );
  if (!found.satisfied) throw new Error(`The list of resources has no row for ${url}`);
  await press(ctx, target(`ha-icon-button[data-attest-delete="${marker}"]`), `Delete ${url}`);
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Delete', within: 'dialog-box' }), 'Confirm the deletion');
  await press(ctx, target('ha-button', { text: 'Not now', within: 'dialog-box' }), 'Refresh later', 10_000);
  await dialogsSettled(ctx);
  const gone = await until(ctx, `(ha) => ({ done: !(${RESOURCE_ROWS})(ha).urls.includes(${JSON.stringify(url)}) })`, `Wait for ${url} to leave the list`, 10_000);
  return gone.satisfied;
}

// Page-side: the custom card on the dashboard showing now, and its clock.
function clockCard(tag: string): string {
  return `(ha) => {
    const view = ha.deepAll('hui-sections-view, hui-masonry-view').find(ha.visible);
    const el = view ? ha.deepAll(${JSON.stringify(tag)}, view).find(ha.visible) : null;
    const header = el ? ha.deepAll('ha-card', el)[0] : null;
    const time = el && el.shadowRoot ? el.shadowRoot.querySelector('.time') : null;
    return { shown: !!el, title: header ? (header.getAttribute('header') || '') : '', time: time ? (time.textContent || '').trim() : '' };
  }`;
}

export const verbs = {
  // The file is where a person copies it by hand: Home Assistant serves the
  // config folder's www at /local/, so the browser can open it there.
  async installedByHand(ctx: VerbContext, body?: { card?: string }): Promise<{ card: string; served: boolean }> {
    const { name, file, tag } = card(body?.card);
    await goto(ctx, `/local/${file}`, `Open /local/${file}`);
    const { text } = await read<{ text: string }>(ctx, `() => ({ text: (document.body && document.body.innerText) || '' })`, `Read /local/${file}`);
    return { card: name, served: text.includes(`customElements.define(TAG`) && text.includes(`'${tag}'`) };
  },

  async addResourceFromLocalFiles(ctx: VerbContext, body?: { card?: string }): Promise<{ url: string; listed: boolean }> {
    const { name, file } = card(body?.card);
    return addResource(ctx, name, file);
  },

  // A fresh load of the list of resources shows this scenario's resource.
  async resourceListed(ctx: VerbContext, body?: { card?: string }): Promise<{ url: string; listed: boolean; urls: string[] }> {
    const { name } = card(body?.card);
    const url = resourceUrl(ctx, name);
    await openResources(ctx);
    const seen = await until<{ urls: string[] }>(ctx, `(ha) => { const r = (${RESOURCE_ROWS})(ha); return { ...r, done: r.urls.includes(${JSON.stringify(url)}) }; }`, `Look for ${url}`, 10_000);
    return { url, listed: seen.satisfied, urls: seen.data?.urls ?? [] };
  },

  async resourceGone(ctx: VerbContext, body?: { card?: string }): Promise<{ url: string; gone: boolean; urls: string[] }> {
    const { name } = card(body?.card);
    const url = resourceUrl(ctx, name);
    await openResources(ctx);
    const urls = await listedUrls(ctx);
    return { url, gone: !urls.includes(url), urls };
  },

  async deleteResource(ctx: VerbContext, body?: { card?: string }): Promise<{ url: string; deleted: boolean }> {
    const { name } = card(body?.card);
    const url = resourceUrl(ctx, name);
    await openResources(ctx);
    return { url, deleted: await deleteResource(ctx, url) };
  },

  // A fresh load of the dashboard (it loads its resources), then Add card >
  // By card > the custom card from the picker, saved as it comes.
  async addCustomCard(ctx: VerbContext, body?: { card?: string; title?: string }): Promise<{ added: boolean }> {
    const { name } = card(body?.card);
    if (!body?.title) throw new Error('addCustomCard needs the dashboard');
    await openDashboard(ctx, body.title);
    await startEditing(ctx);
    await press(ctx, target('button[aria-label="Add card"]', { within: 'hui-sections-view' }), 'Press Add card', 15_000);
    await chooseCardType(ctx, name);
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: CARD_DIALOG }), 'Save the card');
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${CARD_DIALOG}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for the card editor to close', 10_000);
    await dialogsSettled(ctx);
    await stopEditing(ctx);
    return { added: closed.satisfied };
  },

  // A fresh load: the card draws with its title, and its clock runs (the
  // time it shows changes), so the card's own code is working.
  async customCardWorking(ctx: VerbContext, body?: { card?: string; title?: string }): Promise<{ shown: boolean; title: string; ticking: boolean; error: boolean }> {
    const { name, tag } = card(body?.card);
    if (!body?.title) throw new Error('customCardWorking needs the dashboard');
    const { path, title } = dashboardNamed(ctx, body.title);
    await goto(ctx, path, `Open ${title}`);
    const first = await until<{ shown: boolean; title: string; time: string }>(ctx, `(ha) => { const c = (${clockCard(tag)})(ha); return { ...c, done: c.shown && c.time !== '' }; }`, `Wait for the ${name}`, 20_000);
    const before = first.data?.time ?? '';
    // The clock shows seconds and redraws each second.
    const ticked = await until(ctx, `(ha) => { const c = (${clockCard(tag)})(ha); return { ...c, done: c.shown && c.time !== '' && c.time !== ${JSON.stringify(before)} }; }`, `Watch the ${name} tick`, 5_000);
    await waitFor(ctx, target(tag), `The ${name} on ${title}`);
    const { error } = await read<{ error: boolean }>(ctx, `(ha) => ({ error: ha.deepAll('hui-error-card').some(ha.visible) })`, 'Look for a broken card');
    return { shown: first.satisfied, title: first.data?.title ?? '', ticking: ticked.satisfied, error };
  },

  /**
   * Starting state for removing a resource: no resource for the card left by
   * an earlier run on this instance (it would keep the card loading), then
   * this run's resource, and a dashboard with the custom card and a light's
   * tile, the custom card seen working.
   */
  async resourceWithDashboard(ctx: VerbContext, body?: { card?: string; title?: string; light?: string }): Promise<{ title: string; path: string; leftovers: number; working: boolean }> {
    const { name, file, tag } = card(body?.card);
    if (!body?.title) throw new Error('resourceWithDashboard needs the dashboard');
    const light = body.light ? LIGHTS[body.light] : undefined;
    if (!light) throw new Error(`No light is known by the name "${String(body.light)}"; known: ${Object.keys(LIGHTS).join(', ')}`);
    await openResources(ctx);
    let leftovers = 0;
    for (const url of (await listedUrls(ctx)).filter((u) => u.startsWith(`/local/${file}`))) {
      if (!(await deleteResource(ctx, url))) throw new Error(`Could not remove the leftover resource ${url}`);
      leftovers += 1;
    }
    const added = await addResource(ctx, name, file);
    if (!added.listed) throw new Error(`The resource ${added.url} never showed in the list`);
    const { title, path } = await addDashboard(ctx, body.title, 'New dashboard from scratch');
    const yaml = ['views:', '  - title: Home', '    path: home', '    type: sections', '    sections:', '      - type: grid', '        cards:', `          - type: custom:${tag}`, '          - type: tile', `            entity: ${light}`, ''].join('\n');
    await setDashboardYaml(ctx, body.title, yaml);
    await goto(ctx, path, `Open ${title} afresh`);
    const working = await until(ctx, `(ha) => { const c = (${clockCard(tag)})(ha); return { ...c, done: c.shown && c.time !== '' }; }`, `Wait for the ${name}`, 20_000);
    return { title, path, leftovers, working: working.satisfied };
  },

  // Where the custom card was, the dashboard that is open shows Home
  // Assistant's error card ("Configuration error" for an admin), and the
  // card's code is no longer loaded.
  async missingCardMessage(ctx: VerbContext, body?: { card?: string }): Promise<{ message: string; shown: boolean; saysError: boolean; cardLoaded: boolean }> {
    const { name, tag } = card(body?.card);
    // The error card appears only after Home Assistant has waited a moment
    // (2 s) for the card's code to arrive.
    const seen = await until<{ message: string; loaded: boolean }>(
      ctx,
      `(ha) => {
        const view = ha.deepAll('hui-sections-view, hui-masonry-view').find(ha.visible);
        const errors = view ? ha.deepAll('hui-error-card', view).filter(ha.visible) : [];
        // The error card draws its words in its own shadow root.
        const words = errors.flatMap((e) => ha.deepAll('.title, .message', e).filter(ha.visible).map(ha.text)).join(' | ');
        return { done: errors.length > 0 && words !== '', message: words, loaded: !!customElements.get(${JSON.stringify(tag)}) };
      }`,
      `Look for a message where the ${name} was`,
      15_000,
    );
    await waitFor(ctx, target('hui-error-card'), `The message in place of the ${name}`);
    const message = seen.data?.message ?? '';
    return { message, shown: seen.satisfied, saysError: /error/i.test(message), cardLoaded: seen.data?.loaded === true };
  },
};

export const verbsMeta = {
  installedByHand: { title: 'Check the custom card is in the local files' },
  addResourceFromLocalFiles: { title: 'Add a resource from the local files' },
  resourceListed: { title: 'Look for the resource in the list' },
  resourceGone: { title: 'Check the resource left the list' },
  deleteResource: { title: 'Delete a resource' },
  addCustomCard: { title: 'Add the custom card to a dashboard' },
  customCardWorking: { title: 'Check the custom card works' },
  resourceWithDashboard: { title: 'Load a resource and a dashboard that uses it' },
  missingCardMessage: { title: 'Look for the message in place of the missing card' },
};
