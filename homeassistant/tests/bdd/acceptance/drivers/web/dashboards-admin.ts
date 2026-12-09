import type { VerbContext } from '@sageox/attest';

import { addDashboard, dashboardNamed, type DashboardKind, dialogsSettled, listedDashboardTitles, shownName } from './dashboards.js';
import { type CredentialEnv, goto, observe, press, read, target, type, typeFromEnv, until, waitFor } from './home.js';

// Settings > Dashboards: which dashboards exist, which built-in ones show in
// the sidebar, and web pages shown inside Home Assistant.

const LIST = '/config/lovelace/dashboards';
// A dashboard someone made has its own settings dialog; a built-in one
// (Lights, Climate, ...) uses the sidebar panel's.
const DETAIL = 'dialog-lovelace-dashboard-detail, dialog-panel-detail';

const TEMPLATES: Record<string, DashboardKind> = {
  'Overview (Legacy)': 'Overview (Legacy)',
  Map: 'Map',
};

/**
 * Narrow the list to one dashboard with its own search box, so the row's
 * overflow menu is the only one on screen, then open that menu.
 */
async function openRowMenu(ctx: VerbContext, title: string): Promise<void> {
  await goto(ctx, LIST, 'Open Settings > Dashboards');
  await waitFor(ctx, target('ha-button', { text: 'Add dashboard' }), 'Wait for the list of dashboards', 20_000);
  await type(ctx, target('input', { within: 'search-input-outlined, ha-input-search' }), title, `Search for ${title}`);
  // The search also keeps dashboards whose names contain this one ("Climate"
  // keeps "Climate panel 1a2b"), so the row with exactly this title gets a
  // marker and its own menu is pressed.
  const marker = Math.random().toString(16).slice(2, 8);
  const marked = await until<{ titles: string[] }>(
    ctx,
    `(ha) => {
      const rows = ha.deepAll('div.mdc-data-table__row.clickable').filter(ha.visible);
      const titleOf = (r) => ((r.querySelectorAll('.mdc-data-table__cell')[1] || r).innerText || '').split('\\n')[0].trim();
      const mine = rows.filter((r) => titleOf(r) === ${JSON.stringify(title)});
      // Only once the search has narrowed the list (every row matches it),
      // so the list does not redraw under the press.
      const narrowed = rows.length > 0 && rows.every((r) => titleOf(r).toLowerCase().includes(${JSON.stringify(title.toLowerCase())}));
      if (narrowed && mine.length === 1) mine[0].setAttribute('data-attest-row', '${marker}');
      return { done: narrowed && mine.length === 1, titles: rows.map(titleOf) };
    }`,
    `Wait for ${title} in the list`,
    10_000,
  );
  if (!marked.satisfied) throw new Error(`The list shows no single dashboard titled ${title} (found ${JSON.stringify(marked.data?.titles ?? [])})`);
  const menu = target('ha-icon-button', { within: `div.mdc-data-table__row[data-attest-row="${marker}"]` });
  const opened = `(ha) => ({ done: ha.deepAll('ha-dropdown-item').some((i) => ha.visible(i) && ['Edit', 'Set as default'].includes(ha.text(i))) })`;
  await press(ctx, menu, `Open the menu of ${title}`);
  if (!(await until(ctx, opened, `Wait for the menu of ${title}`, 3_000)).satisfied) {
    await press(ctx, menu, `Open the menu of ${title} again`);
    await until(ctx, opened, `Wait for the menu of ${title}`, 5_000);
  }
}

async function openDashboardSettings(ctx: VerbContext, title: string): Promise<void> {
  await openRowMenu(ctx, title);
  await press(ctx, target('ha-dropdown-item', { text: 'Edit' }), 'Choose Edit');
  await waitFor(ctx, target('input[name="title"]', { within: DETAIL }), `Wait for the settings of ${title}`);
}

// The built-in Overview is the household default until someone picks another.
const OVERVIEW = { title: 'Overview', path: '/home' };

/** Which dashboard a plain name means here: the Overview, or one made in the scenario. */
function dashboardMeant(ctx: VerbContext, given: string): { title: string; path: string } {
  return given === OVERVIEW.title ? OVERVIEW : dashboardNamed(ctx, given);
}

const PROFILE_DASHBOARD = 'ha-pick-dashboard-row';

// The accounts the harness made for this instance; the executor types them
// from session env, so the values never reach this driver.
const ACCOUNTS = {
  owner: { username: 'HA_OWNER_USERNAME', password: 'HA_OWNER_PASSWORD' },
  member: { username: 'HA_MEMBER_USERNAME', password: 'HA_MEMBER_PASSWORD' },
} as const satisfies Record<string, { username: CredentialEnv; password: CredentialEnv }>;

/** Is the dialog's switch labelled `label` on? */
async function switchOn(ctx: VerbContext, label: string): Promise<boolean> {
  const { on } = await read<{ on: boolean | null }>(
    ctx,
    `(ha) => {
      const row = ha.deepAll('${DETAIL}').flatMap((d) => ha.deepAll('ha-switch', d)).find((s) => ha.visible(s) && ha.text(s) === ${JSON.stringify(label)});
      const input = row && ha.deepAll('input', row)[0];
      return { on: input ? !!input.checked : null };
    }`,
    `Read "${label}"`,
  );
  if (on === null) throw new Error(`The dashboard settings have no "${label}" switch`);
  return on;
}

async function setSwitch(ctx: VerbContext, label: string, wanted: boolean): Promise<boolean> {
  const before = await switchOn(ctx, label);
  if (before !== wanted) await press(ctx, target('ha-switch', { text: label, within: DETAIL }), `Turn "${label}" ${wanted ? 'on' : 'off'}`);
  return before !== wanted;
}

async function saveSettings(ctx: VerbContext): Promise<void> {
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: DETAIL }), 'Save the dashboard settings');
  const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${DETAIL}').flatMap((d) => ha.deepAll('input[name="title"]', d)).some(ha.visible) })`, 'Wait for the settings to close', 10_000);
  if (!closed.satisfied) throw new Error('The dashboard settings did not close after saving');
}

export const verbs = {
  // --- The dashboard everyone lands on ------------------------------------------

  // The row menu's "Set as default" sets it for every person who has not
  // picked their own in their profile.
  async setHouseholdDefault(ctx: VerbContext, body?: { title?: string }): Promise<{ title: string; isDefault: boolean }> {
    if (!body?.title) throw new Error('setHouseholdDefault needs the dashboard');
    const { title } = dashboardMeant(ctx, body.title);
    await openRowMenu(ctx, title);
    await press(ctx, target('ha-dropdown-item', { text: 'Set as default' }), 'Choose Set as default');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Confirm: shown to everyone who has not picked their own');
    // HA asks first ("Set as default dashboard?"), then marks the household
    // default with an icon next to its name in the list.
    const marked = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('div.mdc-data-table__row.clickable').filter(ha.visible).some((r) => (r.innerText || '').includes(${JSON.stringify(title)}) && ha.deepAll('[id^="default-icon"]', r).some(ha.visible)) })`,
      `Wait for ${title} to be marked as the default`,
      10_000,
    );
    await until(ctx, `(ha) => ({ done: !ha.deepAll('dialog-box').flatMap((d) => ha.deepAll('ha-button', d)).some(ha.visible) })`, 'Wait for the question to close', 10_000);
    await dialogsSettled(ctx);
    return { title, isDefault: marked.satisfied };
  },

  // Opening Home Assistant at its plain address, as a bookmark would.
  async landsOn(ctx: VerbContext, body?: { title?: string }): Promise<{ expected: string; path: string; landed: boolean }> {
    if (!body?.title) throw new Error('landsOn needs the dashboard');
    const meant = dashboardMeant(ctx, body.title);
    await goto(ctx, '/', 'Open Home Assistant');
    const settled = await until<{ path: string }>(
      ctx,
      `(ha) => {
        const path = location.pathname;
        const drawn = ha.deepAll('ha-panel-home, ha-panel-lovelace').some(ha.visible);
        return { done: path !== '/' && drawn, path };
      }`,
      'Wait for the dashboard Home Assistant opens on',
      20_000,
    );
    await waitFor(ctx, target('home-assistant-main'), 'Where Home Assistant opened');
    const path = settled.data?.path ?? '';
    return { expected: meant.path, path, landed: path === meant.path || path.startsWith(`${meant.path}/`) };
  },

  // Someone else signs in on the browser that was just signed out (the
  // household tablet), with their own account. Where they land is for the
  // next step to judge, so this waits only for a dashboard to draw.
  async signInHere(ctx: VerbContext, body?: { as?: string }): Promise<{ signedIn: boolean; path: string }> {
    const account = body?.as === 'member' ? ACCOUNTS.member : body?.as === 'owner' ? ACCOUNTS.owner : null;
    if (!account) throw new Error('signInHere needs "member" or "owner"');
    await waitFor(ctx, target('input[name="username"]'), 'Wait for the sign-in form', 15_000);
    await typeFromEnv(ctx, target('input[name="username"]'), account.username, 'Enter the username');
    await typeFromEnv(ctx, target('input[name="password"]'), account.password, 'Enter the password');
    await press(ctx, target('ha-button', { text: 'Log in' }), 'Press Log in');
    const landed = await until<{ path: string }>(
      ctx,
      `(ha) => ({ done: !location.pathname.startsWith('/auth') && ha.deepAll('ha-panel-home, ha-panel-lovelace').some(ha.visible), path: location.pathname })`,
      'Wait for a dashboard after signing in',
      20_000,
    );
    return { signedIn: landed.satisfied, path: landed.data?.path ?? '' };
  },

  // Profile > Appearance > Dashboard: this person's own default. "Auto" goes
  // back to the household's.
  async pickOwnDefault(ctx: VerbContext, body?: { title?: string }): Promise<{ picked: string; shown: boolean }> {
    if (!body?.title) throw new Error('pickOwnDefault needs the dashboard, or Auto');
    const picked = body.title === 'Auto' ? 'Auto (use system settings)' : dashboardMeant(ctx, body.title).title;
    await goto(ctx, '/profile/preferences', 'Open Profile > Appearance');
    const field = target('ha-combo-box-item', { within: PROFILE_DASHBOARD });
    await waitFor(ctx, field, 'Wait for the Dashboard setting', 15_000);
    await press(ctx, field, 'Open the Dashboard choices');
    await press(ctx, target('ha-dropdown-item', { text: picked, within: PROFILE_DASHBOARD }), `Choose ${picked}`);
    const shown = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('ha-combo-box-item', ha.deepAll('${PROFILE_DASHBOARD}')[0] || document).filter(ha.visible).some((i) => (i.innerText || '').includes(${JSON.stringify(picked)})) })`,
      `Wait for ${picked} to show as the choice`,
      10_000,
    );
    return { picked, shown: shown.satisfied };
  },

  async createFromTemplate(ctx: VerbContext, body?: { title?: string; template?: string }): Promise<{ title: string; created: boolean }> {
    const kind = TEMPLATES[String(body?.template)];
    if (!body?.title || !kind) throw new Error(`createFromTemplate needs a title and one of: ${Object.keys(TEMPLATES).join(', ')}`);
    const { title } = await addDashboard(ctx, body.title, kind);
    return { title, created: true };
  },

  async addWebPage(ctx: VerbContext, body?: { title?: string; address?: string }): Promise<{ title: string; created: boolean }> {
    if (!body?.title || !body.address) throw new Error('addWebPage needs a title and an address');
    const { title } = await addDashboard(ctx, body.title, 'Webpage', body.address);
    ctx.state.set(`webAddress:${body.title}`, body.address);
    return { title, created: true };
  },

  async listed(ctx: VerbContext, body?: { title?: string; fresh?: boolean }): Promise<{ title: string; listed: boolean }> {
    if (!body?.title) throw new Error('listed needs the dashboard title');
    const title = shownName(ctx, body.title);
    if (body.fresh !== false) await goto(ctx, LIST, 'Open Settings > Dashboards');
    const titles = await listedDashboardTitles(ctx, title);
    return { title, listed: titles.includes(title) };
  },

  // Every light the home has (as Home Assistant reports them) is on the
  // dashboard, by the name HA gives it.
  async showsEveryLight(ctx: VerbContext, body?: { title?: string }): Promise<{ lights: string[]; missing: string[]; all: boolean }> {
    if (!body?.title) throw new Error('showsEveryLight needs the dashboard title');
    const { path } = dashboardNamed(ctx, body.title);
    const home = await observe<{ names: string[] }>(
      ctx,
      '/api/states',
      `(states) => ({ done: true, names: states.filter((s) => s.entity_id.startsWith('light.')).map((s) => s.attributes.friendly_name) })`,
      'Read the lights Home Assistant has',
    );
    const lights = home.data?.names ?? [];
    await goto(ctx, path, `Open ${shownName(ctx, body.title)}`);
    const drawn = await until<{ missing: string[] }>(
      ctx,
      `(ha) => {
        const shown = new Set(ha.deepAll('hui-view, hui-masonry-view, hui-sections-view').flatMap((view) => ha.deepAll('*', view)).filter(ha.visible).map(ha.text));
        const missing = ${JSON.stringify(lights)}.filter((name) => !shown.has(name));
        return { done: missing.length === 0, missing };
      }`,
      'Look for every light on the dashboard',
      15_000,
    );
    return { lights, missing: drawn.data?.missing ?? lights, all: lights.length > 0 && drawn.satisfied };
  },

  async deleteDashboard(ctx: VerbContext, body?: { title?: string }): Promise<{ title: string; deleted: boolean }> {
    if (!body?.title) throw new Error('deleteDashboard needs the dashboard title');
    const title = shownName(ctx, body.title);
    await openDashboardSettings(ctx, title);
    await press(ctx, target('ha-button', { text: 'Delete', within: DETAIL }), `Delete ${title}`);
    // HA asks before deleting a whole dashboard.
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Confirm the deletion');
    const gone = await until(ctx, `(ha) => ({ done: !ha.deepAll('div.mdc-data-table__row.clickable').filter(ha.visible).some((r) => (r.innerText || '').includes(${JSON.stringify(title)})) })`, `Wait for ${title} to leave the list`, 10_000);
    return { title, deleted: gone.satisfied };
  },

  async setSidebar(ctx: VerbContext, body?: { titles?: string[]; show?: boolean; adminOnly?: boolean | null }): Promise<{ changed: number; done: boolean }> {
    const titles = (body?.titles ?? []).filter(Boolean);
    if (titles.length === 0 || typeof body?.show !== 'boolean') throw new Error('setSidebar needs the dashboards and whether to show them');
    let changed = 0;
    for (const given of titles) {
      const title = shownName(ctx, given);
      await openDashboardSettings(ctx, title);
      let here = 0;
      if (await setSwitch(ctx, 'Add to sidebar', body.show)) here += 1;
      if (typeof body.adminOnly === 'boolean' && (await setSwitch(ctx, 'Admin-only', body.adminOnly))) here += 1;
      // Already set that way (an earlier run left it so): nothing to update.
      if (here > 0) await saveSettings(ctx);
      else await press(ctx, target('ha-button[slot="secondaryAction"]', { within: DETAIL }), 'Cancel, nothing to change');
      changed += here;
    }
    return { changed, done: true };
  },

  // What someone without access experiences on 2026.11: no message, the
  // frontend sends them to their default dashboard. `everShown` is sticky:
  // the dashboard must never have drawn while the attempt was watched.
  // `path`/`shown` come from the step that made the dashboard when this is
  // another person's session (session state is per person).
  async tryOpenDashboard(ctx: VerbContext, body?: { title?: string; path?: string; shown?: string }): Promise<{ title: string; opened: boolean }> {
    if (!body?.title) throw new Error('tryOpenDashboard needs the dashboard title');
    const { title, path } = body.path ? { title: body.shown ?? body.title, path: body.path } : dashboardNamed(ctx, body.title);
    await goto(ctx, path, `Open ${title}`);
    const watch = await until<{ path: string; onOwnDashboard: boolean; dashboardShown: boolean }>(
      ctx,
      `(ha) => {
        const path = location.pathname;
        const inside = path.startsWith(${JSON.stringify(path)});
        const dashboardShown = inside && ha.deepAll('ha-panel-lovelace').some(ha.visible) && ha.deepAll('hui-view, hui-sections-view, hui-masonry-view').some(ha.visible);
        const onOwnDashboard = !inside && ha.deepAll('ha-panel-home, ha-panel-lovelace').some(ha.visible);
        return { done: dashboardShown || onOwnDashboard, path, onOwnDashboard, dashboardShown };
      }`,
      `Wait for ${title}, or for Home Assistant to refuse it`,
      20_000,
      ['dashboardShown'],
    );
    ctx.state.set(`dashboardAttempt:${body.title}`, JSON.stringify({ everShown: watch.ever.dashboardShown === true, onOwnDashboard: watch.data?.onOwnDashboard === true, path: watch.data?.path ?? null }));
    await waitFor(ctx, target('home-assistant-main'), `After asking for ${title}`);
    return { title, opened: watch.data?.dashboardShown === true };
  },

  async keptOutOfDashboard(ctx: VerbContext, body?: { title?: string }): Promise<{ contentNeverShown: boolean; onDashboard: boolean; path: string | null }> {
    if (!body?.title) throw new Error('keptOutOfDashboard needs the dashboard title');
    const raw = ctx.state.get(`dashboardAttempt:${body.title}`);
    if (typeof raw !== 'string') throw new Error(`No attempt to open the dashboard "${body.title}" was recorded: an earlier step must try to open it`);
    const attempt = JSON.parse(raw) as { everShown: boolean; onOwnDashboard: boolean; path: string | null };
    return { contentNeverShown: !attempt.everShown, onDashboard: attempt.onOwnDashboard, path: attempt.path };
  },

  async openFromSidebar(ctx: VerbContext, body?: { title?: string }): Promise<{ title: string; opened: boolean }> {
    if (!body?.title) throw new Error('openFromSidebar needs the name');
    const title = shownName(ctx, body.title);
    await press(ctx, target('ha-list-item-button', { text: title, within: 'ha-sidebar' }), `Open ${title} from the sidebar`);
    const at = await until(ctx, `() => ({ done: document.title.startsWith(${JSON.stringify(title)}) })`, `Wait for ${title} to open`, 15_000);
    return { title, opened: at.satisfied };
  },

  // A web page dashboard shows the page in a frame inside Home Assistant's
  // own window, under the sidebar and toolbar.
  async webPageShown(ctx: VerbContext, body?: { title?: string }): Promise<{ framed: boolean; insideHomeAssistant: boolean; src: string | null }> {
    if (!body?.title) throw new Error('webPageShown needs the title');
    const address = ctx.state.get(`webAddress:${body.title}`);
    if (typeof address !== 'string') throw new Error(`No web page "${body.title}" was added in this scenario`);
    const title = shownName(ctx, body.title);
    const framed = await until<{ src: string | null; sidebar: boolean; heading: boolean }>(
      ctx,
      `(ha) => {
        const frame = ha.deepAll('hui-iframe-card').flatMap((card) => ha.deepAll('iframe', card)).find(ha.visible);
        const src = frame ? frame.getAttribute('src') : null;
        return {
          done: src === ${JSON.stringify(address)},
          src,
          sidebar: ha.deepAll('ha-sidebar').some(ha.visible),
          heading: document.title.startsWith(${JSON.stringify(title)}),
        };
      }`,
      `Wait for ${address} in a frame`,
      15_000,
    );
    await waitFor(ctx, target('hui-iframe-card'), `${title} open`);
    return { framed: framed.satisfied, insideHomeAssistant: framed.data?.sidebar === true && framed.data?.heading === true, src: framed.data?.src ?? null };
  },
};

export const verbsMeta = {
  setHouseholdDefault: { title: 'Make a dashboard the default for everyone' },
  landsOn: { title: 'Open Home Assistant and see which dashboard it opens on' },
  pickOwnDefault: { title: 'Pick their own default dashboard in their profile' },
  signInHere: { title: 'Sign in on this browser with another account' },
  createFromTemplate: { title: 'Create a dashboard from a ready-made one' },
  addWebPage: { title: 'Add a web page to the sidebar' },
  listed: { title: 'Look for a dashboard in the list' },
  showsEveryLight: { title: "Check the dashboard shows the home's lights" },
  deleteDashboard: { title: 'Delete a dashboard' },
  setSidebar: { title: 'Change which dashboards show in the sidebar' },
  openFromSidebar: { title: 'Open from the sidebar' },
  tryOpenDashboard: { title: 'Try to open a dashboard' },
  keptOutOfDashboard: { title: 'Check they were kept out of the dashboard' },
  webPageShown: { title: 'Check the web page shows inside Home Assistant' },
};
