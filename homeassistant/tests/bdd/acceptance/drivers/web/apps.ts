import type { VerbContext } from '@sageox/attest';

import { capture, goto, origin, press, read, target, type, until, waitFor, waitForPath } from './home.js';
import { appears, runTag } from './login.js';

// Settings > Apps on Home Assistant OS (add-ons before 2026.2): the installed
// apps, the app store, app repositories, and one app's pages (Info,
// Configuration, Log) plus its own interface in the sidebar. Only the
// `supervised` slot has apps.
//
// Two kinds of app appear in scenarios:
// - An app from the official store, by the name the store shows ("File
//   editor", "Mosquitto broker", "Terminal & SSH"). Each scenario uses its own
//   app, because they share the one VM.
// - "Example app", from "Example apps": the suite's app forge
//   (ha/haos/forge/forge.py), a stand-in for an app author's git host. Each
//   scenario gets its own repository there, so the app's real name carries a
//   run tag ("Example app 3f9a"), and the author can publish a new version on
//   cue from the forge's release page.

const INSTALLED = 'ha-config-apps-installed';
const STORE = 'ha-config-apps-available';
const REPOSITORIES = 'ha-config-apps-repositories';
const INFO = 'supervisor-app-info';
const CONFIG = 'supervisor-app-config';
const MORE_INFO = 'ha-more-info-dialog';

export const FORGE_APP = 'Example app';
export const FORGE_REPOSITORY = 'Example apps';
// The forge sits at the VM's port + 6 (scripts/haos.sh port band). Home
// Assistant OS reaches the host at 10.0.2.2, QEMU's alias for it; the
// session's browser uses the host address it reaches Home Assistant at.
const FORGE_PORT_OFFSET = 6;
const VM_HOST_ALIAS = '10.0.2.2';
// Image pulls over the VM's user-mode network: the official apps are 20-150 MB.
const INSTALL_TIMEOUT_MS = 5 * 60_000;

/** The option each official app's run-and-configure scenario flips (a yes/no option). */
// Mosquitto applies "Require Client Certificate" only to its TLS listeners,
// which need certificate files the VM does not have, so the broker starts
// either way: a real, restart-requiring change that cannot break the app.
const OPTION_TO_CHANGE: Readonly<Record<string, string>> = {
  'Mosquitto broker': 'Require Client Certificate',
};

function forgeTag(ctx: VerbContext): string {
  let tag = ctx.state.get('forgeTag');
  if (typeof tag !== 'string') {
    // Lowercase letters and digits, as the forge's repository paths require.
    tag = runTag();
    ctx.state.set('forgeTag', tag);
  }
  return tag;
}

function forgePort(ctx: VerbContext): number {
  return Number(new URL(origin(ctx)).port) + FORGE_PORT_OFFSET;
}

/** The repository URL a person pastes into Home Assistant for this scenario's forge repository. */
function forgeRepositoryUrl(ctx: VerbContext): string {
  return `http://${VM_HOST_ALIAS}:${forgePort(ctx)}/${forgeTag(ctx)}/example-apps`;
}

/** The name Home Assistant shows for an app (or repository) named in a step. */
function shownAppName(ctx: VerbContext, app: string): string {
  return app === FORGE_APP ? `${FORGE_APP} ${forgeTag(ctx)}` : app;
}

function shownRepositoryName(ctx: VerbContext, repository: string): string {
  if (repository !== FORGE_REPOSITORY) throw new Error(`Only the suite's forge repository "${FORGE_REPOSITORY}" can be added, not "${repository}"`);
  return `${FORGE_REPOSITORY} ${forgeTag(ctx)}`;
}

function need(value: string | undefined, what: string): string {
  if (!value) throw new Error(`This step needs ${what}`);
  return value;
}

// --- Reading the apps pages -------------------------------------------------

/** Installed apps by name, with the state each card shows. */
async function installedApps(ctx: VerbContext, waitForName: string | null, timeoutMs = 20_000): Promise<{ name: string; state: string | null }[]> {
  const watch = await until<{ apps: { name: string; state: string | null }[]; loaded: boolean }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('${INSTALLED}')[0];
      const cards = page ? ha.deepAll('supervisor-apps-card-content', page).filter(ha.visible) : [];
      const apps = cards.map((card) => {
        const title = ha.deepAll('.title', card).map(ha.text)[0] || '';
        const state = ha.deepAll('supervisor-apps-state', card)[0];
        return { name: title, state: state ? String(state.state || ha.text(state)) : null };
      });
      // An empty page shows its "no apps installed" card instead.
      const loaded = cards.length > 0 || (!!page && ha.deepAll('button.link', page).some(ha.visible));
      const want = ${JSON.stringify(waitForName)};
      return { done: loaded && (want === null || apps.some((a) => a.name === want)), apps, loaded };
    }`,
    waitForName ? `Look for "${waitForName}" among the installed apps` : 'Read the installed apps',
    timeoutMs,
  );
  return watch.data?.apps ?? [];
}

async function openInstalled(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/config/apps/installed', 'Open Settings > Apps');
  await until(ctx, `(ha) => ({ done: ha.deepAll('${INSTALLED}').some(ha.visible) })`, 'Wait for the installed apps', 20_000);
}

interface AppPage {
  [key: string]: string | boolean | null;
  name: string | null;
  state: string | null;
  version: string | null;
  updateAvailable: boolean;
  installable: boolean;
  path: string;
}

/** What the open app page shows: name, state, current version, the Install button. */
async function appPage(ctx: VerbContext, done: string, label: string, timeoutMs = 20_000): Promise<{ satisfied: boolean; page: AppPage | null }> {
  const watch = await until<AppPage>(
    ctx,
    `(ha) => {
      const info = ha.deepAll('${INFO}').find(ha.visible);
      const addon = info ? info.addon : null;
      const stateEl = info ? ha.deepAll('supervisor-apps-state', info)[0] : null;
      const versionLine = info ? ha.deepAll('.description', info).map(ha.text).find((t) => t.startsWith('Current version:')) : null;
      const page = {
        name: addon ? String(addon.name) : null,
        state: stateEl ? String(stateEl.state) : null,
        version: versionLine ? versionLine.replace('Current version:', '').replace(/\\(.*\\)/, '').trim() : null,
        updateAvailable: info ? ha.deepAll('ha-button', info).some((b) => ha.visible(b) && ha.text(b) === 'Update') : false,
        installable: info ? ha.deepAll('ha-progress-button', info).some((b) => ha.visible(b) && ha.text(b) === 'Install') : false,
        path: location.pathname,
      };
      return { done: !!info && (${done}), ...page };
    }`,
    label,
    timeoutMs,
  );
  return { satisfied: watch.satisfied, page: watch.data };
}

/** Open an installed app's Info page from its card. */
async function openInstalledApp(ctx: VerbContext, shown: string): Promise<void> {
  await openInstalled(ctx);
  await installedApps(ctx, shown);
  await press(ctx, target('ha-card', { textIncludes: shown, within: INSTALLED }), `Open "${shown}"`);
  await appPage(ctx, 'page.name === ' + JSON.stringify(shown), `Wait for "${shown}"`);
  ctx.state.set(`appPath:${shown}`, (await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Note the app page')).path);
}

/** Open the store and search for the app the way a person does; true once its card shows. */
async function findInStore(ctx: VerbContext, shown: string): Promise<boolean> {
  await goto(ctx, '/config/apps/available', 'Open the app store');
  // The store page's only text field is its search box.
  const search = target('input', { within: STORE });
  await waitFor(ctx, search, 'Wait for the app store', 30_000);
  await type(ctx, search, shown, `Search for "${shown}"`);
  return appears(ctx, target('supervisor-apps-card-content', { textIncludes: shown, within: STORE }), `Wait for "${shown}" in the store`, 30_000);
}

async function installFromStore(ctx: VerbContext, shown: string): Promise<boolean> {
  await press(ctx, target('ha-card', { textIncludes: shown, within: STORE }), `Open "${shown}" in the store`);
  const install = target('ha-progress-button', { text: 'Install', within: INFO });
  await waitFor(ctx, install, `Wait for "${shown}"'s Install button`, 20_000);
  await press(ctx, install, `Install "${shown}"`);
  // Installed: the page grows its Start button (and the Configuration tab).
  const done = await appPage(ctx, 'page.state !== null && !page.installable', `Wait for "${shown}" to install`, INSTALL_TIMEOUT_MS);
  await capture(ctx, `"${shown}" installed`);
  return done.satisfied;
}

async function pressControl(ctx: VerbContext, shown: string, control: 'Start' | 'Stop' | 'Restart', want: 'started' | 'stopped'): Promise<boolean> {
  await press(ctx, target('ha-progress-button', { text: control, within: INFO }), `${control} "${shown}"`);
  const done = await appPage(ctx, `page.state === ${JSON.stringify(want)}`, `Wait for "${shown}" to show ${want}`, 120_000);
  await capture(ctx, `"${shown}" ${want}`);
  return done.satisfied;
}

/** Add the scenario's forge repository through Apps > Repositories > Add. */
async function addForgeRepository(ctx: VerbContext): Promise<{ added: boolean; url: string; shown: string }> {
  const url = forgeRepositoryUrl(ctx);
  const shown = shownRepositoryName(ctx, FORGE_REPOSITORY);
  await goto(ctx, '/config/apps/repositories', 'Open Apps > Repositories');
  const add = target('ha-button', { text: 'Add', within: REPOSITORIES });
  await waitFor(ctx, add, 'Wait for Repositories', 20_000);
  await press(ctx, add, 'Press Add');
  const field = target('input', { within: 'dialog-box' });
  await waitFor(ctx, field, 'Wait for the repository address');
  await type(ctx, field, url, `Enter ${url}`);
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Add', within: 'dialog-box' }), 'Press Add');
  const added = await repositoryRow(ctx, shown, 60_000);
  return { added, url, shown };
}

async function repositoryRow(ctx: VerbContext, shown: string, timeoutMs: number): Promise<boolean> {
  const watch = await until(
    ctx,
    `(ha) => {
      const page = ha.deepAll('${REPOSITORIES}')[0];
      const rows = page ? ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).map(ha.text) : [];
      return { done: rows.some((r) => r.startsWith(${JSON.stringify(shown)})), rows: rows.slice(0, 10) };
    }`,
    `Look for "${shown}" among the repositories`,
    timeoutMs,
  );
  await capture(ctx, 'App repositories');
  return watch.satisfied;
}

/**
 * Make sure the app is installed (from the forge, for "Example app"). Returns
 * the name Home Assistant shows for it and leaves its Info page open.
 */
async function ensureInstalled(ctx: VerbContext, app: string): Promise<{ shown: string; installed: boolean }> {
  const shown = shownAppName(ctx, app);
  await openInstalled(ctx);
  const apps = await installedApps(ctx, null);
  if (!apps.some((a) => a.name === shown)) {
    if (app === FORGE_APP && !(await addForgeRepository(ctx)).added) return { shown, installed: false };
    if (!(await findInStore(ctx, shown))) return { shown, installed: false };
    if (!(await installFromStore(ctx, shown))) return { shown, installed: false };
  }
  await openInstalledApp(ctx, shown);
  return { shown, installed: true };
}

export const verbs = {
  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    await openInstalled(ctx);
    return { opened: true };
  },

  // Given: uninstall it first if an earlier run left it installed.
  async notInstalled(ctx: VerbContext, body?: { app?: string }): Promise<{ notInstalled: boolean }> {
    const shown = shownAppName(ctx, need(body?.app, 'the app name'));
    await openInstalled(ctx);
    if ((await installedApps(ctx, null)).some((a) => a.name === shown)) {
      await openInstalledApp(ctx, shown);
      await press(ctx, target('ha-icon-button[slot="trigger"]', { within: INFO }), 'Open the app menu');
      await press(ctx, target('ha-dropdown-item', { text: 'Uninstall', within: INFO }), 'Choose Uninstall');
      await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Uninstall', within: 'dialog-box' }), 'Confirm Uninstall');
      await appPage(ctx, 'page.installable || !location.pathname.startsWith("/config/app/")', `Wait for "${shown}" to uninstall`, 120_000);
    }
    await openInstalled(ctx);
    const still = (await installedApps(ctx, null)).some((a) => a.name === shown);
    return { notInstalled: !still };
  },

  async find(ctx: VerbContext, body?: { app?: string }): Promise<{ found: boolean; shown: string }> {
    const shown = shownAppName(ctx, need(body?.app, 'the app name'));
    const found = await findInStore(ctx, shown);
    await capture(ctx, `"${shown}" in the store`);
    return { found, shown };
  },

  // From the store, where `find` left the browser.
  async install(ctx: VerbContext, body?: { app?: string }): Promise<{ installed: boolean }> {
    const shown = shownAppName(ctx, need(body?.app, 'the app name'));
    return { installed: await installFromStore(ctx, shown) };
  },

  async installedListed(ctx: VerbContext, body?: { app?: string }): Promise<{ listed: boolean }> {
    const shown = shownAppName(ctx, need(body?.app, 'the app name'));
    await openInstalled(ctx);
    const apps = await installedApps(ctx, shown);
    await capture(ctx, 'Installed apps');
    return { listed: apps.some((a) => a.name === shown) };
  },

  // Every installed app's card says whether it is running.
  async statesAtAGlance(ctx: VerbContext): Promise<{ allShown: boolean; count: number }> {
    await openInstalled(ctx);
    const apps = await installedApps(ctx, null);
    await capture(ctx, 'Which apps are running');
    // Each card's indicator: Running, Stopped, or Error for an app that
    // exited on its own; every one tells the owner whether it runs.
    return { allShown: apps.length > 0 && apps.every((a) => a.state === 'started' || a.state === 'stopped' || a.state === 'error'), count: apps.length };
  },

  // Given: installed and stopped, so the scenario's own Start is what starts it.
  async haveInstalled(ctx: VerbContext, body?: { app?: string }): Promise<{ installed: boolean; stopped: boolean }> {
    const { shown, installed } = await ensureInstalled(ctx, need(body?.app, 'the app name'));
    if (!installed) return { installed, stopped: false };
    const now = await appPage(ctx, 'page.state !== null', `Read "${shown}"'s state`);
    const stopped = now.page?.state === 'started' ? await pressControl(ctx, shown, 'Stop', 'stopped') : true;
    return { installed, stopped };
  },

  async haveInstalledAndStarted(ctx: VerbContext, body?: { app?: string }): Promise<{ installed: boolean; started: boolean }> {
    const { shown, installed } = await ensureInstalled(ctx, need(body?.app, 'the app name'));
    if (!installed) return { installed, started: false };
    const now = await appPage(ctx, 'page.state !== null', `Read "${shown}"'s state`);
    const started = now.page?.state === 'started' ? true : await pressControl(ctx, shown, 'Start', 'started');
    return { installed, started };
  },

  async start(ctx: VerbContext, body?: { app?: string }): Promise<{ started: boolean }> {
    const shown = shownAppName(ctx, need(body?.app, 'the app name'));
    await openInstalledApp(ctx, shown);
    return { started: await pressControl(ctx, shown, 'Start', 'started') };
  },

  async stop(ctx: VerbContext, body?: { app?: string }): Promise<{ stopped: boolean }> {
    const shown = shownAppName(ctx, need(body?.app, 'the app name'));
    await openInstalledApp(ctx, shown);
    return { stopped: await pressControl(ctx, shown, 'Stop', 'stopped') };
  },

  // The state the app's own page shows, read afresh.
  async state(ctx: VerbContext, body?: { app?: string }): Promise<{ state: string | null }> {
    const shown = shownAppName(ctx, need(body?.app, 'the app name'));
    await openInstalledApp(ctx, shown);
    const now = await appPage(ctx, 'page.state === "started" || page.state === "stopped"', `Read "${shown}"'s state`);
    await capture(ctx, `"${shown}"`);
    return { state: now.page?.state ?? null };
  },

  // The Log tab of the app whose page is open shows its log lines.
  async readLog(ctx: VerbContext): Promise<{ readable: boolean; lines: number }> {
    const tab = target('a[href$="/logs"]', { within: 'hass-tabs-subpage' });
    await press(ctx, tab, 'Open the Log tab');
    const watch = await until<{ lines: number }>(
      ctx,
      `(ha) => {
        const card = ha.deepAll('error-log-card').find(ha.visible);
        const text = card ? ha.deepAll('ha-ansi-to-html, .entry, pre, .line', card).map(ha.text).join('\\n') || ha.text(card) : '';
        const lines = text.split('\\n').filter((l) => l.trim().length > 0).length;
        return { done: lines > 1, lines };
      }`,
      'Wait for the log',
      30_000,
    );
    await capture(ctx, "The app's log");
    return { readable: watch.satisfied, lines: watch.data?.lines ?? 0 };
  },

  // Configuration tab: flip the app's yes/no option, Save, and accept Home
  // Assistant's offer to restart the app.
  async changeOptionAndRestart(ctx: VerbContext, body?: { app?: string }): Promise<{ saved: boolean; restarted: boolean; option: string; value: boolean }> {
    const app = need(body?.app, 'the app name');
    const option = OPTION_TO_CHANGE[app];
    if (!option) throw new Error(`No option chosen for "${app}" (OPTION_TO_CHANGE in drivers/web/apps.ts)`);
    const shown = shownAppName(ctx, app);
    await openInstalledApp(ctx, shown);
    await press(ctx, target('a[href$="/config"]', { within: 'hass-tabs-subpage' }), 'Open the Configuration tab');
    const toggle = target('ha-switch', { textIncludes: option, within: CONFIG });
    await waitFor(ctx, toggle, `Wait for "${option}"`, 20_000);
    const before = await read<{ checked: boolean }>(ctx, optionState(option), `Read "${option}"`);
    await press(ctx, toggle, `Flip "${option}"`);
    await press(ctx, target('ha-progress-button', { text: 'Save', within: CONFIG }), 'Press Save');
    const restart = target('ha-button[slot="primaryAction"]', { text: 'Restart', within: 'dialog-box' });
    const asked = await appears(ctx, restart, 'Wait for the offer to restart the app', 15_000);
    if (asked) await press(ctx, restart, 'Restart the app');
    ctx.state.set(`option:${shown}`, JSON.stringify({ option, value: !before.checked }));
    const back = await until(ctx, `(ha) => ({ done: !ha.deepAll('dialog-box').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for the restart to finish', 120_000);
    await capture(ctx, 'Option saved and app restarted');
    return { saved: true, restarted: asked && back.satisfied, option, value: !before.checked };
  },

  // After a fresh load: the option holds its new value and the app runs.
  async runningWithChangedOption(ctx: VerbContext, body?: { app?: string }): Promise<{ running: boolean; optionKept: boolean }> {
    const shown = shownAppName(ctx, need(body?.app, 'the app name'));
    const changed = JSON.parse(String(ctx.state.get(`option:${shown}`) ?? 'null')) as { option: string; value: boolean } | null;
    if (!changed) throw new Error('No option was changed: an earlier step must change it');
    await openInstalledApp(ctx, shown);
    const now = await appPage(ctx, 'page.state === "started"', `Wait for "${shown}" to run`, 60_000);
    await press(ctx, target('a[href$="/config"]', { within: 'hass-tabs-subpage' }), 'Open the Configuration tab');
    await waitFor(ctx, target('ha-switch', { textIncludes: changed.option, within: CONFIG }), `Wait for "${changed.option}"`, 20_000);
    const after = await read<{ checked: boolean }>(ctx, optionState(changed.option), `Read "${changed.option}"`);
    return { running: now.page?.state === 'started', optionKept: after.checked === changed.value };
  },

  // Info page: turn on "Show in sidebar"; done once the sidebar lists the app.
  async showInSidebar(ctx: VerbContext, body?: { app?: string }): Promise<{ shown: boolean; title: string | null }> {
    const shown = shownAppName(ctx, need(body?.app, 'the app name'));
    await openInstalledApp(ctx, shown);
    const mark = `sidebar-${runTag()}`;
    const row = await read<{ found: boolean; checked: boolean; title: string | null; slug: string | null }>(
      ctx,
      `(ha) => {
        const info = ha.deepAll('${INFO}').find(ha.visible);
        const row = info ? ha.deepAll('ha-row-item', info).find((r) => ha.deepAll('span[slot="headline"]', r).some((h) => ha.text(h) === 'Show in sidebar')) : null;
        if (row) row.setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
        const toggle = row ? ha.deepAll('ha-switch', row)[0] : null;
        const addon = info ? info.addon : null;
        return { found: !!toggle, checked: !!(toggle && toggle.checked), title: addon ? (addon.ingress_panel_title || null) : null, slug: addon ? String(addon.slug) : null };
      }`,
      'Find Show in sidebar',
    );
    if (!row.found) throw new Error(`"${shown}" offers no Show in sidebar (it has no interface of its own)`);
    if (!row.checked) await press(ctx, target('ha-switch', { within: `[data-bdd-mark="${mark}"]` }), 'Turn on Show in sidebar');
    ctx.state.set(`appSlug:${shown}`, String(row.slug));
    const listed = await until<{ title: string | null }>(
      ctx,
      `() => {
        const hass = document.querySelector('home-assistant').hass;
        const panel = hass && hass.panels ? hass.panels[${JSON.stringify(row.slug)}] : null;
        return { done: !!panel, title: panel ? String(panel.title) : null };
      }`,
      'Wait for the app in the sidebar',
      20_000,
    );
    if (listed.data?.title) ctx.state.set(`appPanel:${shown}`, listed.data.title);
    await capture(ctx, 'Shown in the sidebar');
    return { shown: listed.satisfied, title: listed.data?.title ?? null };
  },

  async openFromSidebar(ctx: VerbContext, body?: { app?: string }): Promise<{ opened: boolean }> {
    const shown = shownAppName(ctx, need(body?.app, 'the app name'));
    const title = String(ctx.state.get(`appPanel:${shown}`) ?? '');
    const slug = String(ctx.state.get(`appSlug:${shown}`) ?? '');
    if (!title || !slug) throw new Error(`"${shown}" was not shown in the sidebar by an earlier step`);
    await goto(ctx, '/home', 'Back to the Overview');
    await press(ctx, target('ha-list-item-button', { text: title, within: 'ha-sidebar' }), `Choose "${title}" in the sidebar`);
    return { opened: await waitForPath(ctx, `/${slug}$`, `Wait for "${title}" to open`, 20_000) };
  },

  // The app's own page loaded inside Home Assistant (its ingress frame).
  async ownInterfaceShown(ctx: VerbContext): Promise<{ shown: boolean; title: string | null }> {
    const watch = await until<{ title: string | null }>(
      ctx,
      `(ha) => {
        const panel = ha.deepAll('ha-panel-app').find(ha.visible);
        const frame = panel ? ha.deepAll('iframe', panel).find(ha.visible) : null;
        const doc = frame ? frame.contentDocument : null;
        const loaded = !!frame && frame.classList.contains('loaded');
        const content = !!doc && !!doc.body && doc.body.children.length > 0 && doc.body.textContent !== '502: Bad Gateway';
        return { done: loaded && content, title: doc ? doc.title : null };
      }`,
      "Wait for the app's own interface",
      60_000,
    );
    await capture(ctx, "The app's own interface");
    return { shown: watch.satisfied, title: watch.data?.title ?? null };
  },

  // --- The forge: repositories and new versions ---

  async addRepository(ctx: VerbContext, body?: { repository?: string }): Promise<{ added: boolean }> {
    shownRepositoryName(ctx, need(body?.repository, 'the repository name'));
    return { added: (await addForgeRepository(ctx)).added };
  },

  async repositoryListed(ctx: VerbContext, body?: { repository?: string }): Promise<{ listed: boolean }> {
    const shown = shownRepositoryName(ctx, need(body?.repository, 'the repository name'));
    await goto(ctx, '/config/apps/repositories', 'Open Apps > Repositories');
    return { listed: await repositoryRow(ctx, shown, 20_000) };
  },

  // Given: the app's author publishes its next version on the forge, then
  // Jordan's Home Assistant checks for updates (Apps > Check for updates).
  async newerVersionAvailable(ctx: VerbContext, body?: { app?: string }): Promise<{ published: boolean; available: boolean; version: string | null }> {
    const app = need(body?.app, 'the app name');
    if (app !== FORGE_APP) throw new Error(`Only "${FORGE_APP}" (the suite's forge) can get a new version on cue, not "${app}"`);
    const shown = shownAppName(ctx, app);
    const page = `${new URL(origin(ctx)).protocol}//${new URL(origin(ctx)).hostname}:${forgePort(ctx)}/${forgeTag(ctx)}`;
    await goto(ctx, page, "Open the app author's release page");
    await press(ctx, target('button#publish'), 'Publish the next version');
    const note = await until<{ version: string | null }>(
      ctx,
      `() => { const m = /Published version (\\S+)/.exec((document.querySelector('#note') || {}).textContent || ''); return { done: !!m, version: m ? m[1] : null }; }`,
      'Wait for the release',
      15_000,
    );
    const version = note.data?.version ?? null;
    if (version) ctx.state.set(`newVersion:${shown}`, version);
    // Check for updates, then look at the app's page. Each check pulls every
    // app repository, and a pull already running for another scenario's
    // check (started before this release) makes this one skip the repository;
    // the page also waits for the app's update entity. So, like a person,
    // check again when the update has not shown up yet.
    let offered = { satisfied: false, page: null as AppPage | null };
    for (let attempt = 1; attempt <= 4 && !offered.satisfied; attempt += 1) {
      await openInstalled(ctx);
      await press(ctx, target('ha-icon-button[slot="toolbar-icon"]', { within: INSTALLED }), `Check for updates (try ${attempt})`);
      // Home Assistant says how many app updates it found once it has checked.
      await until(
        ctx,
        `(ha) => ({ done: ha.deepAll('ha-toast').some((t) => /app updates? available/.test((t.shadowRoot ? t.shadowRoot.textContent : t.textContent) || '')) })`,
        'Wait for Home Assistant to finish checking',
        60_000,
      );
      await openInstalledApp(ctx, shown);
      offered = await appPage(ctx, 'page.updateAvailable', `Look for "${shown}"'s update (try ${attempt})`, 30_000);
    }
    await capture(ctx, 'Update available');
    return { published: !!version, available: offered.satisfied, version };
  },

  // Info page > Update > "Keep backup of the last version" on > Update.
  async updateWithBackup(ctx: VerbContext, body?: { app?: string }): Promise<{ updated: boolean; backupChosen: boolean }> {
    const shown = shownAppName(ctx, need(body?.app, 'the app name'));
    ctx.state.set('backupsAfter', String(Date.now()));
    await openInstalledApp(ctx, shown);
    await press(ctx, target('ha-button', { text: 'Update', within: INFO }), 'Press Update');
    const updated = await updateFromDialog(ctx, shown);
    return updated;
  },

  async onNewerVersion(ctx: VerbContext, body?: { app?: string }): Promise<{ newer: boolean; version: string | null }> {
    const shown = shownAppName(ctx, need(body?.app, 'the app name'));
    const expected = String(ctx.state.get(`newVersion:${shown}`) ?? '');
    await openInstalledApp(ctx, shown);
    const now = await appPage(ctx, `page.version === ${JSON.stringify(expected)}`, `Read "${shown}"'s version`, 30_000);
    await capture(ctx, `"${shown}" version`);
    return { newer: !!expected && now.page?.version === expected, version: now.page?.version ?? null };
  },
};

function optionState(option: string): string {
  return `(ha) => {
    const config = ha.deepAll('${CONFIG}').find(ha.visible);
    const toggle = config ? ha.deepAll('ha-switch', config).find((s) => ha.text(s).includes(${JSON.stringify(option)})) : null;
    return { checked: !!(toggle && toggle.checked) };
  }`;
}

/**
 * In an update's dialog (more-info), turn on "Keep backup of the last
 * version" and press Update; done once Home Assistant reports the update
 * installed. Shared with the Updates page path (drivers/web/updates.ts).
 */
export async function updateFromDialog(ctx: VerbContext, shown: string): Promise<{ updated: boolean; backupChosen: boolean }> {
  await waitFor(ctx, target('more-info-update', { within: MORE_INFO }), "Wait for the update's dialog", 20_000);
  const mark = `backup-${runTag()}`;
  const row = await read<{ found: boolean; checked: boolean }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('more-info-update').find(ha.visible);
      const toggle = dialog ? ha.deepAll('ha-switch, ha-checkbox', dialog).find(ha.visible) : null;
      if (toggle) toggle.setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
      return { found: !!toggle, checked: !!(toggle && toggle.checked) };
    }`,
    'Find the backup choice',
  );
  if (row.found && !row.checked) await press(ctx, target(`[data-bdd-mark="${mark}"]`), 'Turn on the backup before updating');
  const chosen = await read<{ checked: boolean }>(
    ctx,
    `(ha) => ({ checked: ha.deepAll('[data-bdd-mark="${mark}"]').some((t) => t.checked === true) })`,
    'Check the backup choice is on',
  );
  await press(ctx, target('ha-button', { text: 'Update', within: 'more-info-update' }), `Update "${shown}"`);
  const done = await until(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant').hass;
      const s = Object.values(hass.states).find((e) => e.entity_id.startsWith('update.') && String(e.attributes.friendly_name || '').startsWith(${JSON.stringify(shown)}));
      return { done: !!s && s.state === 'off' && !s.attributes.in_progress, installing: !!(s && s.attributes.in_progress) };
    }`,
    `Wait for "${shown}" to update`,
    10 * 60_000,
    ['installing'],
  );
  await capture(ctx, `"${shown}" updated`);
  return { updated: done.satisfied, backupChosen: chosen.checked };
}

export const verbsMeta = {
  open: { title: 'Open Apps' },
  notInstalled: { title: 'Make sure the app is not installed' },
  find: { title: 'Find the app in the store' },
  install: { title: 'Install the app' },
  installedListed: { title: 'Look for the app among the installed apps' },
  statesAtAGlance: { title: 'Check every app shows whether it runs' },
  haveInstalled: { title: 'Have the app installed' },
  haveInstalledAndStarted: { title: 'Have the app installed and running' },
  start: { title: 'Start the app' },
  stop: { title: 'Stop the app' },
  state: { title: "Read the app's state" },
  readLog: { title: "Read the app's log" },
  changeOptionAndRestart: { title: 'Change an option and restart' },
  runningWithChangedOption: { title: 'Check the app runs with the changed option' },
  showInSidebar: { title: 'Show the app in the sidebar' },
  openFromSidebar: { title: 'Open the app from the sidebar' },
  ownInterfaceShown: { title: "Check the app's own interface shows" },
  addRepository: { title: 'Add an app repository' },
  repositoryListed: { title: 'Look for the repository' },
  newerVersionAvailable: { title: 'A newer version is available' },
  updateWithBackup: { title: 'Update the app with a backup first' },
  onNewerVersion: { title: 'Check the app is on its newer version' },
};
