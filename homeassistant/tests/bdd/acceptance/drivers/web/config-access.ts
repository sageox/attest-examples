import type { VerbContext } from '@sageox/attest';

import { addDashboard, setDashboardYaml } from './dashboards.js';
import { DASHBOARD_PATH, capture, goto, verbs as home, hover, observe, press, read, target, type, until, useSlot, waitFor, waitForPath } from './home.js';
import { appears, markOne, runTag, signOutHere } from './login.js';
import { listed, type ListPage } from './scripts.js';
import { DEEP_TEXT, automationShown, placeConfigFile, removeDownloader, setUpDownloader } from './tools.js';
import { verbs as automations } from './automations.js';
import { verbs as backups } from './backups.js';
import { verbs as energy } from './energy.js';
import { verbs as fixture } from './fixture.js';
import { addUser } from './users.js';
import { performActionYaml } from './tools.js';

// What Home Assistant's docs say about configuration files, access and
// recovery, checked against what HA does: packages, !secret, the reload and
// restart guards, alerts, passwords and sessions.
//
// Most of it starts from a YAML file a person edits outside the browser. This
// fixture has no file editor, so a scenario writes those files through Home
// Assistant's own Downloader integration (tools.ts setUpDownloader /
// placeConfigFile) from synthetic variants of the fixture's own files
// (fixtures/blueprints/config-*.yaml), and every scenario puts the originals
// back before it ends.

const YAML_TOOL = 'tools-yaml-config';
const HELPER_LIST: ListPage = { path: '/config/helpers', picker: 'ha-config-helpers', noun: 'helper' };
const CONFIRM = 'dialog-box';
// How long something that should NOT appear gets after a fresh load: the
// frontend draws a list within a second or two of connecting.
const ABSENT_AFTER_MS = 3_000;

function need(verb: string, body: Record<string, unknown> | undefined, ...keys: string[]): Record<string, string> {
  for (const key of keys) {
    if (body?.[key] === undefined || body[key] === '') throw new Error(`${verb} needs ${keys.join(', ')}`);
  }
  return body as Record<string, string>;
}

function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`No ${what} recorded yet: an earlier step must set it up`);
  return value;
}

/** Downloader once, then each [fixture, path] saved in order; true when every file landed. */
async function placeFiles(ctx: VerbContext, files: readonly (readonly [string, string])[]): Promise<{ downloader: boolean; placed: boolean }> {
  const downloader = await setUpDownloader(ctx);
  let placed = downloader.ready;
  for (const [fixture, path] of files) placed = (await placeConfigFile(ctx, fixture, path)).placed && placed;
  return { downloader: downloader.ready, placed };
}

/**
 * Tools > YAML > YAML configuration reloading > `item` (the button's own
 * label, "Input booleans", "All YAML configuration"). The button flashes
 * green (success) or red (error) for two seconds; true on green.
 */
async function reloadFromTools(ctx: VerbContext, item: string): Promise<boolean> {
  await goto(ctx, '/config/tools/yaml', 'Open Tools > YAML');
  const reload = target('ha-call-service-button', { text: item, within: YAML_TOOL });
  await waitFor(ctx, reload, 'Wait for the reload list', 20_000);
  await press(ctx, reload, `Reload ${item}`);
  const watch = await until(
    ctx,
    `(ha) => {
      const tool = ha.deepAll('${YAML_TOOL}')[0];
      const button = tool ? ha.deepAll('ha-call-service-button', tool).find((b) => ha.text(b) === ${JSON.stringify(item)}) : null;
      const progress = button ? ha.deepAll('ha-progress-button', button)[0] : null;
      const result = progress ? progress._result || null : null;
      return { done: !!result, success: result === 'success', failure: result === 'error' };
    }`,
    `Wait for ${item} to reload`,
    20_000,
    ['success', 'failure'],
  );
  await capture(ctx, `${item} reloaded`);
  return watch.ever.success === true && watch.ever.failure !== true;
}

/** Whether Home Assistant has an entity with this friendly name, waited for `want` (REST, read-only). */
async function entityExists(ctx: VerbContext, name: string, want: boolean, timeoutMs: number): Promise<{ exists: boolean; state: string | null }> {
  const seen = await observe<{ count: number; state: string | null }>(
    ctx,
    '/api/states',
    `(states) => { const found = states.filter((s) => s.attributes && s.attributes.friendly_name === ${JSON.stringify(name)}); return { done: (found.length > 0) === ${want}, count: found.length, state: found[0] ? found[0].state : null }; }`,
    `Is "${name}" in Home Assistant?`,
    timeoutMs,
  );
  return { exists: (seen.data?.count ?? 0) > 0, state: seen.data?.state ?? null };
}

// --- Packages (docs/configuration/packages) ---------------------------------

const NIGHT_MODE = 'Night mode';
const PACKAGE_HELPER = 'Garage night mode';

/** The Check configuration result still on screen in Tools > YAML: its headline, errors and warnings. */
async function checkShown(ctx: VerbContext): Promise<{ headline: string; invalid: boolean; errors: string; warnings: string }> {
  const seen = await until<{ headline: string; invalid: boolean; errors: string; warnings: string }>(
    ctx,
    `(ha) => {
      const tool = ha.deepAll('${YAML_TOOL}')[0];
      const result = tool ? ha.deepAll('.validate-result', tool).find(ha.visible) : null;
      const alerts = (type) => tool ? ha.deepAll('ha-alert[alert-type="' + type + '"]', tool).filter(ha.visible).map((a) => (${DEEP_TEXT})(a)).join(' | ') : '';
      return { done: !!result, headline: result ? ha.text(result) : '', invalid: !!result && result.classList.contains('invalid'), errors: alerts('error'), warnings: alerts('warning') };
    }`,
    'Read the configuration check',
    10_000,
  );
  await capture(ctx, 'The configuration check');
  return { headline: seen.data?.headline ?? '', invalid: seen.data?.invalid === true, errors: seen.data?.errors ?? '', warnings: seen.data?.warnings ?? '' };
}

// --- Secrets (docs/configuration/secrets) -----------------------------------

// The two hand-written automations, by the name the list shows, with the `id`
// their fixture gives them (the editor's address).
const YAML_AUTOMATIONS: Readonly<Record<string, string>> = {
  'Porch light at dusk': 'bdd_porch_light_at_dusk',
  'Garage code reminder': 'bdd_garage_code_reminder',
};

function yamlAutomationId(name: string | undefined): string {
  const id = name ? YAML_AUTOMATIONS[name] : undefined;
  if (!id) throw new Error(`The hand-written automations are ${Object.keys(YAML_AUTOMATIONS).join(' and ')}, not "${String(name)}"`);
  return id;
}

/**
 * Open an automation from the automation list the way a person does: search
 * for it, then press its row. What Home Assistant shows then: the editor, an
 * error dialog ("Error loading automation"), or the read-only view with its
 * "cannot be edited from the UI" notice.
 */
async function openFromList(ctx: VerbContext, name: string): Promise<{ editor: boolean; readOnly: boolean; error: string | null; notice: string | null; path: string }> {
  await goto(ctx, '/config/automation/dashboard', 'Open Automations');
  const search = target('input[placeholder$=" automations"], input[placeholder$=" automation"]', { within: 'ha-automation-picker' });
  await waitFor(ctx, search, 'Wait for the automation list', 20_000);
  await type(ctx, search, name, `Search for "${name}"`);
  const row = target('.mdc-data-table__row', { textIncludes: name, within: 'ha-automation-picker' });
  await waitFor(ctx, row, `Wait for "${name}" in the list`, 10_000);
  await press(ctx, row, `Open "${name}"`);
  const seen = await until<{ editor: boolean; readOnly: boolean; error: string | null; notice: string | null; path: string }>(
    ctx,
    `(ha) => {
      const box = ha.deepAll('${CONFIRM}').find((d) => d.shadowRoot && /Error loading automation/.test(d.shadowRoot.textContent || ''));
      const error = box ? (box.shadowRoot.textContent || '').replace(/\\s+/g, ' ').trim() : null;
      const editor = ha.deepAll('ha-automation-editor').find(ha.visible);
      const notice = editor ? ha.deepAll('ha-alert[alert-type="warning"]', editor).filter(ha.visible).map((a) => (${DEEP_TEXT})(a)).find((t) => /cannot be edited/.test(t)) || null : null;
      const loaded = !!editor && ha.deepAll('ha-automation-trigger, manual-automation-editor, ha-yaml-editor', editor).some(ha.visible) && (${DEEP_TEXT})(editor).includes(${JSON.stringify(name)});
      return { done: !!error || loaded, editor: loaded && !notice, readOnly: loaded && !!notice, error, notice, path: location.pathname };
    }`,
    `Wait for "${name}" to open`,
    15_000,
  );
  await capture(ctx, `"${name}" opened`);
  const d = seen.data;
  // Close the error so the next page is reachable, as a person presses OK.
  if (d?.error) await press(ctx, target('ha-button[slot="primaryAction"]', { within: CONFIRM }), 'Press OK');
  return { editor: d?.editor === true, readOnly: d?.readOnly === true, error: d?.error ?? null, notice: d?.notice ?? null, path: d?.path ?? '' };
}

// --- Reloading from a dashboard (common-tasks/general/restarting) -----------

// The two buttons on the scenario's dashboard, by the name each shows.
const RELOAD_ALL_BUTTON = 'Reload all configuration';
const REQUEST_BUTTON = 'Ask the automation to reload';
const RELOAD_DASHBOARD_YAML = `views:
  - title: Home
    path: home
    type: sections
    sections:
      - type: grid
        cards:
          - type: button
            name: ${RELOAD_ALL_BUTTON}
            icon: mdi:reload
            tap_action:
              action: perform-action
              perform_action: homeassistant.reload_all
          - type: button
            name: ${REQUEST_BUTTON}
            icon: mdi:gesture-tap-button
            tap_action:
              action: perform-action
              perform_action: input_button.press
              target:
                entity_id: input_button.reload_request
`;

// The toggle each configuration.yaml variant adds as proof of a reload.
const RELOAD_PROOFS: Readonly<Record<string, string>> = {
  'Reload proof one': 'config-configuration-reload-proof-one',
  'Reload proof two': 'config-configuration-reload-proof-two',
};

function proofFixture(helper: string | undefined): string {
  const fixture = helper ? RELOAD_PROOFS[helper] : undefined;
  if (!fixture) throw new Error(`The reload proofs are ${Object.keys(RELOAD_PROOFS).join(' and ')}, not "${String(helper)}"`);
  return fixture;
}

/** Page-side: every toast message on screen. */
const TOASTS = `(ha) => ha.deepAll('ha-toast').flatMap((t) => ha.deepAll('span.message', t)).map(ha.text).filter(Boolean)`;

// --- Passwords and sessions (docs/authentication) ---------------------------

const PROFILE_SECURITY = '/profile/security';
const TOKENS_CARD = 'ha-refresh-tokens-card';

/** Where a browser is now: signed in to the app, or on the sign-in page. Page-side. */
const SIGNED_IN_OR_ASKED = `(ha) => {
  const root = document.querySelector('home-assistant');
  const hass = root ? root.hass : undefined;
  const form = ha.deepAll('input[name="username"]').some(ha.visible);
  const onSignIn = location.pathname.startsWith('/auth/authorize') || form;
  const app = ha.deepAll('home-assistant-main').some(ha.visible);
  const user = hass && hass.user ? hass.user.name : null;
  return { done: onSignIn || (!!user && app && !!hass.connected), onSignIn, signedIn: !!user && app && !onSignIn, user, path: location.pathname };
}`;

/** Type a username and a password into the sign-in form and press Log in; true once the dashboard shows. */
async function signInAs(ctx: VerbContext, username: string, password: string): Promise<boolean> {
  const user = target('input[name="username"]');
  await waitFor(ctx, user, 'Wait for the sign-in form', 20_000);
  await type(ctx, user, username, 'Enter the username');
  await type(ctx, target('input[name="password"]'), password, 'Enter the password');
  await press(ctx, target('ha-button', { text: 'Log in' }), 'Press Log in');
  return waitForPath(ctx, DASHBOARD_PATH, 'Wait for the dashboard', 20_000);
}

// --- Alerts (integrations/alert) --------------------------------------------

const GARAGE_DOOR = 'Garage door';
const GARAGE_ALERT = 'Garage door is open';
const ALERT_MESSAGE = 'Garage door is open';
const DONE_MESSAGE = 'Garage door is closed';
// The alert repeats every 0.1 minutes (config-configuration-garage-alert.yaml).
const REPEAT_MS = 6_000;
// Watching for a repeat that must not come: two whole repeat periods, plus
// one for a loaded host's timer and websocket delivery.
const NO_REPEAT_WATCH_MS = 3 * REPEAT_MS;
const GARAGE_DASHBOARD_YAML = `views:
  - title: Garage
    path: garage
    type: sections
    sections:
      - type: grid
        cards:
          - type: entities
            title: Garage
            entities:
              - entity: input_boolean.garage_door
                name: ${GARAGE_DOOR}
              - entity: alert.garage_door_open
                name: ${GARAGE_ALERT}
`;

/** Page-side: the open notification drawer's notifications whose text includes `text`. */
function drawerCount(text: string): string {
  return `(ha) => {
    const drawer = ha.deepAll('notification-drawer')[0];
    const open = !!drawer && ha.deepAll('.notifications', drawer).some(ha.visible);
    const items = drawer ? ha.deepAll('persistent-notification-item', drawer).filter(ha.visible) : [];
    const count = items.filter((item) => (${DEEP_TEXT})(item).includes(${JSON.stringify(text)})).length;
    return { open, count };
  }`;
}

async function openDrawer(ctx: VerbContext): Promise<void> {
  const open = await read<{ open: boolean }>(ctx, `(ha) => (${drawerCount('')})(ha)`, 'Is the notification drawer open?');
  if (open.open) return;
  const button = target('#sidebar-notifications', { within: 'ha-sidebar' });
  await waitFor(ctx, button, 'Wait for Notifications in the sidebar', 20_000);
  await press(ctx, button, 'Open Notifications');
  await waitFor(ctx, target('.notifications', { within: 'notification-drawer' }), 'Wait for the notifications', 10_000);
}

/**
 * The toggle row on the garage dashboard whose name is exactly `row` ("Garage
 * door" is also the start of "Garage door is open"), by its switch.
 */
async function flipRow(ctx: VerbContext, row: string, label: string): Promise<void> {
  const mark = `row-${runTag()}`;
  const { count } = await read<{ count: number }>(
    ctx,
    `(ha) => {
      const nameOf = (r) => { const info = ha.deepAll('.info', r)[0]; return info ? (info.innerText || '').split('\\n')[0].trim() : ''; };
      const rows = ha.deepAll('hui-toggle-entity-row').filter(ha.visible).filter((r) => nameOf(r) === ${JSON.stringify(row)});
      if (rows.length === 1) rows[0].setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
      return { count: rows.length };
    }`,
    `Find the row "${row}"`,
  );
  if (count !== 1) throw new Error(`Expected one row "${row}" on the garage dashboard, found ${count}`);
  await press(ctx, target('ha-switch', { within: `[data-bdd-mark="${mark}"]` }), label);
}

async function openGarageDashboard(ctx: VerbContext): Promise<void> {
  await goto(ctx, remembered(ctx, 'garageDashboardPath', 'garage dashboard'), 'Open the garage dashboard');
  await waitFor(ctx, target('hui-toggle-entity-row', { textIncludes: GARAGE_DOOR }), 'Wait for the garage dashboard', 20_000);
}


// --- App repositories on Home Assistant OS (common-tasks/os/apps) -----------

const REPOSITORIES = 'ha-config-apps-repositories';
const STORE = 'ha-config-apps-available';
const FORGE_REPOSITORY = 'Example apps';
const FORGE_APP = 'Example app';

/** The forge repository's name as Home Assistant shows it: apps.ts tags it per run ("Example apps 3f9a"). */
function forgeShown(ctx: VerbContext, base: string): string {
  const tag = ctx.state.get('forgeTag');
  if (typeof tag !== 'string') throw new Error(`No "${base}" was added in this scenario: an earlier step must add the forge repository`);
  return `${base} ${tag}`;
}

/** Apps > Repositories, freshly loaded: mark the row of `shown`; null when there is none. */
async function repositoryRowMark(ctx: VerbContext, shown: string): Promise<string | null> {
  await goto(ctx, '/config/apps/repositories', 'Open Apps > Repositories');
  await waitFor(ctx, target('ha-button', { text: 'Add', within: REPOSITORIES }), 'Wait for Repositories', 20_000);
  const mark = `repo-${runTag()}`;
  const seen = await until<{ found: boolean; rows: number }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('${REPOSITORIES}')[0];
      const rows = page ? ha.deepAll('.mdc-data-table__row', page).filter(ha.visible) : [];
      const row = rows.find((r) => ha.text(r).startsWith(${JSON.stringify(shown)}));
      if (row) row.setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
      // The list draws once the Supervisor answered: rows, or its empty text.
      const loaded = rows.length > 0 || (!!page && /You don't have any app repositories/.test((${DEEP_TEXT})(page)));
      return { done: !!row || loaded, found: !!row, rows: rows.length };
    }`,
    `Look for "${shown}" among the repositories`,
    20_000,
  );
  await capture(ctx, 'App repositories');
  return seen.data?.found ? mark : null;
}

/** The Remove control of a marked repository row: whether a person can press it, and what its tooltip says. */
async function removeControl(ctx: VerbContext, mark: string): Promise<{ enabled: boolean; tooltip: string }> {
  const button = target('ha-icon-button.delete', { within: `[data-bdd-mark="${mark}"]` });
  await hover(ctx, button, 'Rest the mouse on Remove');
  const seen = await read<{ enabled: boolean; tooltip: string }>(
    ctx,
    `(ha) => {
      const row = ha.deepAll('[data-bdd-mark="${mark}"]')[0];
      const button = row ? ha.deepAll('ha-icon-button.delete', row)[0] : null;
      const tip = row ? ha.deepAll('ha-tooltip', row).map((t) => (t.textContent || '').trim()).filter(Boolean)[0] || '' : '';
      return { enabled: !!button && !ha.disabled(button), tooltip: tip };
    }`,
    'Read the Remove control',
  );
  await capture(ctx, 'The Remove control');
  return seen;
}

/** Press a marked row's Remove, confirm, and wait for the row to go; true once it is gone. */
async function removeMarkedRepository(ctx: VerbContext, mark: string, shown: string): Promise<{ error: string | null; gone: boolean }> {
  await press(ctx, target('ha-icon-button.delete', { within: `[data-bdd-mark="${mark}"]` }), `Press Remove on "${shown}"`);
  const confirm = target('ha-button[slot="primaryAction"]', { text: 'Remove', within: CONFIRM });
  await waitFor(ctx, confirm, `Wait for "Are you sure you want to remove ${shown}?"`);
  await press(ctx, confirm, 'Confirm Remove');
  const after = await until<{ gone: boolean; error: string | null }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('${REPOSITORIES}')[0];
      const still = page ? ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).some((r) => ha.text(r).startsWith(${JSON.stringify(shown)})) : true;
      const box = ha.deepAll('${CONFIRM}').find((d) => d.shadowRoot && ha.deepAll('ha-button', d).some(ha.visible) && !/Are you sure/.test(d.shadowRoot.textContent || ''));
      const error = box ? (box.shadowRoot.textContent || '').replace(/\\s+/g, ' ').trim() : null;
      return { done: !still || !!error, gone: !still, error };
    }`,
    `Wait for "${shown}" to leave the list`,
    30_000,
  );
  await capture(ctx, 'After Remove');
  return { error: after.data?.error ?? null, gone: after.data?.gone === true };
}

// --- A broken configuration.yaml: reload, restart, recovery mode ------------
// (common-tasks/general/restarting, docs/troubleshooting_general)

const SYSTEM_NAV = 'ha-config-system-navigation';
const RESTART_DIALOG = 'dialog-restart';
const LOGS_PAGE = 'ha-config-logs';
const LOG_CARD = 'system-log-card';
const LOG_DETAIL = 'dialog-system-log-detail';
// What the restart confirmation lists while a script runs (frontend
// automation-restart-status): the running ones, or that none are.
const RUNNING_SCRIPT = 'Night watch';

/** The frontend is connected to a running Home Assistant with someone signed in. Page-side. */
const USABLE = `(ha) => {
  const root = document.querySelector('home-assistant');
  const hass = root ? root.hass : undefined;
  return { done: !!(hass && hass.connected && hass.config && hass.config.state === 'RUNNING' && hass.user) && ha.deepAll('home-assistant-main').some(ha.visible) };
}`;

/** Settings > System, the power icon: the restart menu (Quick reload, Restart, More options). */
async function openRestartMenu(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/config/system', 'Open Settings > System');
  const power = target('button[aria-label="Restart Home Assistant"]', { within: SYSTEM_NAV });
  await waitFor(ctx, power, 'Wait for the restart control', 20_000);
  await press(ctx, power, 'Press the restart (power) icon');
  await waitFor(ctx, target('ha-list-item-button', { text: 'Quick reload', within: RESTART_DIALOG }), 'Wait for the restart menu');
}

/** Page-side: an alert or confirmation dialog on screen, as its whole text. */
const DIALOG_TEXT = `(ha) => { const d = ha.deepAll('${CONFIRM}').find((x) => x.shadowRoot && ha.deepAll('ha-button', x).some(ha.visible)); return d ? (d.shadowRoot.textContent || '').replace(/\\s+/g, ' ').trim() : ''; }`;

/** Close an alert dialog with its own button, as a person presses OK. */
async function closeAlert(ctx: VerbContext): Promise<void> {
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: CONFIRM }), 'Press OK');
  await until(ctx, `(ha) => ({ done: (${DIALOG_TEXT})(ha) === '' })`, 'Wait for the message to close', 10_000);
}

/** The notification titled `title` in the sidebar's drawer: its text and where its links go. */
async function notificationNamed(ctx: VerbContext, title: string): Promise<{ shown: boolean; message: string; links: string[] }> {
  await goto(ctx, '/config/system', 'Open Settings > System');
  await openDrawer(ctx);
  const seen = await until<{ shown: boolean; message: string; links: string[] }>(
    ctx,
    `(ha) => {
      const drawer = ha.deepAll('notification-drawer')[0];
      const items = drawer ? ha.deepAll('persistent-notification-item', drawer).filter(ha.visible) : [];
      const item = items.find((i) => ha.deepAll('[slot="header"]', i).map(ha.text).join(' ').trim() === ${JSON.stringify(title)});
      const message = item ? (${DEEP_TEXT})(item) : '';
      const links = item ? ha.deepAll('a', item).map((a) => a.getAttribute('href') || '') : [];
      return { done: !!item, shown: !!item, message: message.trim().slice(0, 300), links };
    }`,
    `Look for the notification "${title}"`,
    15_000,
  );
  await capture(ctx, `The notification "${title}"`);
  return { shown: seen.data?.shown === true, message: seen.data?.message ?? '', links: seen.data?.links ?? [] };
}

/**
 * Settings > System > Logs: the condensed list, and the raw log behind
 * "Show raw logs". `mentioning` picks the entry to open for its full text.
 */
async function readLogs(ctx: VerbContext, mentioning: RegExp): Promise<{ entries: string[]; detail: string; raw: string }> {
  await goto(ctx, '/config/logs', 'Open Settings > System > Logs');
  await waitFor(ctx, target(LOG_CARD, { within: LOGS_PAGE }), 'Wait for the logs', 20_000);
  const list = await until<{ entries: string[] }>(
    ctx,
    `(ha) => {
      const card = ha.deepAll('${LOG_CARD}')[0];
      const entries = card ? ha.deepAll('ha-list-item', card).filter(ha.visible).map((i) => ha.text(i)) : [];
      const loaded = !!card && !ha.deepAll('ha-spinner', card).some(ha.visible);
      return { done: loaded && entries.some((e) => new RegExp(${JSON.stringify(mentioning.source)}).test(e)), entries: entries.slice(0, 40) };
    }`,
    'Read the logged errors',
    10_000,
  );
  const entries = list.data?.entries ?? [];
  let detail = '';
  const hit = entries.find((e) => mentioning.test(e));
  if (hit) {
    const mark = `log-${runTag()}`;
    await read(ctx, `(ha) => { const card = ha.deepAll('${LOG_CARD}')[0]; const item = card ? ha.deepAll('ha-list-item', card).filter(ha.visible).find((i) => new RegExp(${JSON.stringify(mentioning.source)}).test(ha.text(i))) : null; if (item) item.setAttribute('data-bdd-mark', ${JSON.stringify(mark)}); return { ok: !!item }; }`, 'Find the entry');
    await press(ctx, target(`[data-bdd-mark="${mark}"]`), 'Open the entry');
    const shown = await until<{ text: string }>(ctx, `(ha) => { const d = ha.deepAll('${LOG_DETAIL}')[0]; const text = d ? (${DEEP_TEXT})(d) : ''; return { done: text.length > 0, text }; }`, 'Read the entry', 10_000);
    detail = shown.data?.text ?? '';
    await capture(ctx, 'The log entry');
  }
  // The raw log: what Home Assistant wrote to its log file this run.
  await goto(ctx, '/config/logs', 'Open the logs again');
  const toggle = target('ha-button, ha-dropdown-item, ha-list-item', { text: 'Show raw logs', within: LOGS_PAGE });
  if (!(await appears(ctx, toggle, 'Look for Show raw logs', 5_000))) {
    await press(ctx, target('ha-icon-button[slot="trigger"]', { within: LOGS_PAGE }), 'Open the logs menu');
  }
  await press(ctx, target('ha-button, ha-dropdown-item, ha-list-item', { text: 'Show raw logs' }), 'Show raw logs');
  const raw = await until<{ text: string }>(ctx, `(ha) => { const card = ha.deepAll('error-log-card')[0]; const text = card ? (${DEEP_TEXT})(card) : ''; return { done: text.length > 200, text }; }`, 'Read the raw log', 15_000);
  await capture(ctx, 'The raw log');
  return { entries, detail, raw: raw.data?.text ?? '' };
}

/**
 * In recovery mode a page load of any Settings address lands on the
 * dashboard instead, so the way in is the one a person clicks: the sidebar's
 * Settings, then System, then `page` ("Backups", "Logs").
 */
async function systemPageByClicking(ctx: VerbContext, page: string): Promise<void> {
  await goto(ctx, '/', 'Open Home Assistant');
  const settings = target('ha-list-item-button', { text: 'Settings', within: 'ha-sidebar' });
  await waitFor(ctx, settings, 'Wait for the sidebar', 20_000);
  await press(ctx, settings, 'Open Settings');
  const system = target('span[slot="headline"]', { text: 'System', within: 'ha-config-dashboard' });
  await waitFor(ctx, system, 'Wait for Settings', 20_000);
  await press(ctx, system, 'Open System');
  const item = target('span[slot="headline"]', { text: page, within: SYSTEM_NAV });
  await waitFor(ctx, item, 'Wait for System', 20_000);
  await press(ctx, item, `Open ${page}`);
}

// --- Trusted networks (docs/authentication/providers) -----------------------

const AUTH_FLOW = 'ha-auth-flow';
const PICK_PROVIDER = 'ha-pick-auth-provider';
const TRUSTED_NAME = 'Trusted Networks';

/** The sign-in page as drawn: which form, and what else it offers. Page-side. */
const SIGN_IN_PAGE = `(ha) => {
  const flow = ha.deepAll('${AUTH_FLOW}').find(ha.visible);
  const password = !!flow && ha.deepAll('input[name="password"]', flow).some(ha.visible);
  // A few users are offered as radio buttons, more as a dropdown.
  const userPicker = !!flow && !password && ha.deepAll('ha-radio-option, ha-radio, ha-select, ha-picker-field, ha-combo-box, select', flow).some(ha.visible);
  // 2026.11 draws the other ways to log in as ha-list-item rows.
  const offered = ha.deepAll('${PICK_PROVIDER}').flatMap((p) => ha.deepAll('ha-list-item, ha-list-item-button', p)).filter(ha.visible).map((i) => ha.text(i).trim());
  const root = document.querySelector('home-assistant');
  const hass = root ? root.hass : undefined;
  const app = ha.deepAll('home-assistant-main').some(ha.visible) && !!(hass && hass.user && hass.connected);
  return { onAuth: location.pathname.startsWith('/auth/authorize'), password, userPicker, offered, app, user: app ? hass.user.name : null, path: location.pathname };
}`;

interface SignInPage {
  [key: string]: string | boolean | string[] | null;
  onAuth: boolean;
  password: boolean;
  userPicker: boolean;
  offered: string[];
  app: boolean;
  user: string | null;
}

// --- Backups and history (common-tasks/general/backups) ---------------------

const BACKUP_OVERVIEW = 'ha-config-backup-overview';
const GENERATE = 'ha-dialog-generate-backup';
const BACKUP_DETAILS = 'ha-config-backup-details';

/** Complete Home Assistant's backup setup if it asks for it first (Recommended), as backups.ts does. */
async function setUpBackupsIfAsked(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/config/backup/overview', 'Open Settings > System > Backups');
  await waitFor(ctx, target('ha-button[slot="fab"]', { within: BACKUP_OVERVIEW }), 'Wait for Backups', 20_000);
  const setup = target('ha-button', { text: 'Set up backups', within: 'ha-backup-overview-onboarding' });
  if (!(await appears(ctx, setup, 'Does Home Assistant ask to set up backups?', 3_000))) return;
  await press(ctx, setup, 'Press Set up backups');
  const dialog = 'ha-dialog-backup-onboarding';
  const next = target('ha-button[slot="primaryAction"]', { text: 'Next', within: dialog });
  if (await appears(ctx, next, 'Wait for the setup', 10_000)) await press(ctx, next, 'Next (the encryption key)');
  const recommended = target('span[slot="headline"]', { text: 'Recommended', within: dialog });
  if (!(await appears(ctx, recommended, 'Wait for the setup choices', 5_000))) await press(ctx, next, 'Next');
  await press(ctx, recommended, 'Choose Recommended');
  await until(ctx, `(ha) => ({ done: !ha.deepAll('${dialog}').some((d) => ha.deepAll('*', d).some((e) => e.tagName === 'WA-DIALOG' && e.open)) })`, 'Wait for the setup to save', 15_000);
}

/** Backup now > Manual backup, named, with History switched off; true once it is listed. */
async function backupWithoutHistory(ctx: VerbContext, name: string): Promise<{ listed: boolean; historyOff: boolean }> {
  await setUpBackupsIfAsked(ctx);
  await goto(ctx, '/config/backup/overview', 'Open Settings > System > Backups');
  const now = target('ha-button[slot="fab"]', { within: BACKUP_OVERVIEW });
  await waitFor(ctx, now, 'Wait for Backup now', 20_000);
  await until(ctx, `(ha) => ({ done: ha.deepAll('${BACKUP_OVERVIEW}').flatMap((o) => ha.deepAll('ha-button[slot="fab"]', o)).some((b) => !ha.disabled(b)) })`, 'Wait for Backup now to be free', 120_000);
  await press(ctx, now, 'Press Backup now');
  await press(ctx, target('span[slot="headline"]', { text: 'Manual backup', within: 'ha-dialog-new-backup' }), 'Choose Manual backup');
  const history = target('ha-switch#database', { within: GENERATE });
  await waitFor(ctx, history, 'Wait for what to back up');
  const on = await read<{ checked: boolean }>(ctx, `(ha) => { const s = ha.deepAll('${GENERATE}').flatMap((d) => ha.deepAll('ha-switch#database', d))[0]; return { checked: !!s && s.checked === true }; }`, 'Is History included?');
  if (on.checked) await press(ctx, history, 'Switch History off');
  const after = await read<{ checked: boolean }>(ctx, `(ha) => { const s = ha.deepAll('${GENERATE}').flatMap((d) => ha.deepAll('ha-switch#database', d))[0]; return { checked: !!s && s.checked === true }; }`, 'Is History off now?');
  await capture(ctx, 'What to back up');
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Next', within: GENERATE }), 'Next');
  const nameField = target('input', { within: 'ha-input[name="name"]' });
  await waitFor(ctx, nameField, 'Wait for the backup name');
  await type(ctx, nameField, name, `Name it "${name}"`);
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create backup', within: GENERATE }), 'Press Create backup');
  await goto(ctx, '/config/backup/backups', 'Open the backup list');
  const listed = await until(
    ctx,
    `(ha) => { const page = ha.deepAll('ha-config-backup-backups')[0]; const all = page && Array.isArray(page.backups) ? page.backups : []; return { done: all.some((b) => b.name === ${JSON.stringify(name)}) }; }`,
    `Wait for "${name}" in the list`,
    120_000,
  );
  await capture(ctx, 'The backup list');
  return { listed: listed.satisfied, historyOff: !after.checked };
}

/** The Energy dashboard's total for `meter` over the period on screen, and the grid bars' sum (null when nothing is drawn). */
async function energyShown(ctx: VerbContext, meter: string): Promise<{ total: number | null; bars: number | null; text: string }> {
  const seen = await until<{ total: string | null; bars: number | null; text: string }>(
    ctx,
    `(ha) => {
      const table = ha.deepAll('hui-energy-sources-table-card').find(ha.visible);
      const rows = table ? [...table.shadowRoot.querySelectorAll('tr')].map((tr) => [...tr.children].map((td) => (td.innerText || '').trim())) : [];
      const row = rows.find((r) => r.includes(${JSON.stringify(meter)}));
      const total = row ? row[row.indexOf(${JSON.stringify(meter)}) + 1] || null : null;
      const card = ha.deepAll('hui-energy-usage-graph-card').find(ha.visible);
      const base = card ? ha.deepAll('ha-chart-base', card)[0] : null;
      const option = base && base.chart ? base.chart.getOption() : null;
      const series = option ? option.series.filter((s) => String(s.id || '').endsWith('-from_grid')) : [];
      const points = series.flatMap((s) => (s.data || []).map((d) => { const v = Array.isArray(d) ? d : d && d.value; return v ? Number(v[1]) : 0; }));
      const bars = series.length ? points.reduce((a, b) => a + b, 0) : null;
      const page = ha.deepAll('ha-panel-energy').find(ha.visible);
      const text = page ? (${DEEP_TEXT})(page).slice(0, 400) : '';
      return { done: total !== null || bars !== null || /no data|There is no data/i.test(text), total, bars, text };
    }`,
    `Read the energy of "${meter}"`,
    20_000,
  );
  await capture(ctx, `Energy of ${meter}`);
  const raw = seen.data?.total ?? null;
  const total = raw === null ? null : Number((raw.match(/-?\d+(?:[.,]\d+)?/) || ['NaN'])[0].replace(',', '.'));
  return { total: total !== null && Number.isFinite(total) ? total : null, bars: seen.data?.bars ?? null, text: seen.data?.text ?? '' };
}

export const verbs = {

  // --- A broken configuration.yaml ------------------------------------------------

  // A light group with a typo: its list of lights never closes.
  async makeTypo(ctx: VerbContext): Promise<{ placed: boolean }> {
    return { placed: (await placeFiles(ctx, [['config-configuration-typo', 'configuration.yaml']])).placed };
  },

  // The restart menu > Quick reload: Home Assistant checks the files first and
  // answers with an alert when it refuses.
  async quickReload(ctx: VerbContext): Promise<{ answered: boolean; refused: boolean; message: string }> {
    await openRestartMenu(ctx);
    await press(ctx, target('ha-list-item-button', { text: 'Quick reload', within: RESTART_DIALOG }), 'Choose Quick reload');
    const seen = await until<{ text: string }>(ctx, `(ha) => { const text = (${DIALOG_TEXT})(ha); return { done: text !== '', text }; }`, 'Wait for Home Assistant to answer', 15_000);
    await capture(ctx, 'After Quick reload');
    const message = seen.data?.text ?? '';
    if (message) await closeAlert(ctx);
    ctx.state.set('reloadAnswer', message);
    return { answered: seen.satisfied, refused: /Failed to reload configuration/.test(message), message: message.slice(0, 400) };
  },

  async reloadRefusedShown(ctx: VerbContext): Promise<{ failed: boolean; notValid: boolean; namesFile: boolean; message: string }> {
    const message = String(ctx.state.get('reloadAnswer') ?? '');
    return { failed: /Failed to reload configuration/.test(message), notValid: /configuration is not valid/.test(message), namesFile: message.includes('configuration.yaml'), message: message.slice(0, 400) };
  },

  // The restart menu > Restart Home Assistant > Restart. With a broken file
  // Home Assistant answers with an alert and keeps running; the verb watches
  // for either the alert or Home Assistant going away.
  async tryRestart(ctx: VerbContext): Promise<{ refused: boolean; wentAway: boolean; message: string }> {
    await openRestartMenu(ctx);
    await press(ctx, target('ha-list-item-button', { text: 'Restart Home Assistant', within: RESTART_DIALOG }), 'Choose Restart Home Assistant');
    const confirm = target('ha-button[slot="primaryAction"]', { text: 'Restart', within: CONFIRM });
    await waitFor(ctx, confirm, 'Wait for the restart confirmation');
    await press(ctx, confirm, 'Confirm the restart');
    const seen = await until<{ text: string; away: boolean }>(
      ctx,
      `(ha) => { const text = (${DIALOG_TEXT})(ha); const r = document.querySelector('home-assistant'); const away = !!(r && r.hass && r.hass.connected === false); return { done: /Failed/.test(text) || away, text, away }; }`,
      'Wait for Home Assistant to answer',
      30_000,
      ['away'],
    );
    await capture(ctx, 'After asking for a restart');
    const message = seen.data?.text ?? '';
    if (/Failed/.test(message)) await closeAlert(ctx);
    // Still the same running Home Assistant a moment later.
    const up = await until(ctx, USABLE, 'Is Home Assistant still running?', 10_000);
    ctx.state.set('restartAnswer', JSON.stringify({ message, wentAway: seen.ever.away === true, up: up.satisfied }));
    return { refused: /Failed to restart Home Assistant/.test(message), wentAway: seen.ever.away === true, message: message.slice(0, 400) };
  },

  async restartRefusedShown(ctx: VerbContext): Promise<{ failed: boolean; notValid: boolean; stayedUp: boolean; message: string }> {
    const answer = JSON.parse(remembered(ctx, 'restartAnswer', 'restart attempt')) as { message: string; wentAway: boolean; up: boolean };
    return {
      failed: /Failed to restart Home Assistant/.test(answer.message),
      notValid: /cannot restart because the configuration is not valid/.test(answer.message),
      stayedUp: !answer.wentAway && answer.up,
      message: answer.message.slice(0, 400),
    };
  },

  async notificationPointsToLogs(ctx: VerbContext, body?: { title?: string }): Promise<{ shown: boolean; linksToLogs: boolean; message: string }> {
    const { title } = need('notificationPointsToLogs', body, 'title');
    const seen = await notificationNamed(ctx, title);
    return { shown: seen.shown, linksToLogs: seen.links.some((href) => href.endsWith('/config/logs')), message: seen.message };
  },

  // Settings > System > Logs: the entry about configuration.yaml, opened.
  async logsNameTypo(ctx: VerbContext): Promise<{ listed: boolean; namesFile: boolean; namesLine: boolean; detail: string }> {
    const logs = await readLogs(ctx, /configuration\.yaml|configuration is not valid/);
    const text = logs.detail || logs.raw;
    return { listed: logs.entries.some((e) => /configuration/.test(e)), namesFile: text.includes('configuration.yaml'), namesLine: /line \d+/.test(text), detail: text.slice(0, 400) };
  },

  // The typo fixed (the list of lights closed), the YAML scripts reloaded, and
  // the script "Night watch" started: it waits ten minutes, so it is running
  // when Home Assistant is asked to restart.
  async fixTypoAndStartScript(ctx: VerbContext): Promise<{ placed: boolean; reloaded: boolean; started: boolean; running: boolean }> {
    const placed = (await placeConfigFile(ctx, 'config-configuration-typo-fixed', 'configuration.yaml')).placed;
    const reloaded = await reloadFromTools(ctx, 'Scripts');
    const started = (await performActionYaml(ctx, 'action: script.turn_on\ntarget:\n  entity_id: script.night_watch\n', `Start "${RUNNING_SCRIPT}"`)).ran;
    const running = await until(ctx, `() => { const s = document.querySelector('home-assistant').hass.states['script.night_watch']; return { done: !!s && s.state === 'on' }; }`, `Wait for "${RUNNING_SCRIPT}" to run`, 10_000);
    return { placed, reloaded, started, running: running.satisfied };
  },

  // Restart from the restart menu, reading what the confirmation says it will
  // interrupt before confirming; then Home Assistant goes and comes back.
  async restartReadingInterruptions(ctx: VerbContext): Promise<{ listsScript: boolean; wentAway: boolean; cameBack: boolean; confirmation: string }> {
    await openRestartMenu(ctx);
    await press(ctx, target('ha-list-item-button', { text: 'Restart Home Assistant', within: RESTART_DIALOG }), 'Choose Restart Home Assistant');
    const confirm = target('ha-button[slot="primaryAction"]', { text: 'Restart', within: CONFIRM });
    await waitFor(ctx, confirm, 'Wait for the restart confirmation');
    const text = await until<{ text: string }>(ctx, `(ha) => { const d = ha.deepAll('${CONFIRM}')[0]; const text = d ? (${DEEP_TEXT})(d) : ''; return { done: /currently running/.test(text), text }; }`, 'Read what the restart will interrupt', 10_000);
    await capture(ctx, 'The restart confirmation');
    await press(ctx, confirm, 'Confirm the restart');
    const gone = await until(ctx, `() => { const r = document.querySelector('home-assistant'); return { done: !!(r && r.hass && r.hass.connected === false) }; }`, 'Wait for Home Assistant to go away', 30_000);
    const back = await until(ctx, USABLE, 'Wait for Home Assistant to come back', 180_000);
    await capture(ctx, 'Home Assistant is back');
    const confirmation = (text.data?.text ?? '').replace(/\s+/g, ' ').trim();
    ctx.state.set('restartConfirmation', confirmation);
    return { listsScript: /will be interrupted/.test(confirmation) && confirmation.includes(RUNNING_SCRIPT), wentAway: gone.satisfied, cameBack: back.satisfied, confirmation: confirmation.slice(0, 300) };
  },

  async interruptionListed(ctx: VerbContext, body?: { script?: string }): Promise<{ listed: boolean; confirmation: string }> {
    const { script } = need('interruptionListed', body, 'script');
    const confirmation = remembered(ctx, 'restartConfirmation', 'restart confirmation');
    return { listed: /will be interrupted/.test(confirmation) && confirmation.includes(script), confirmation: confirmation.slice(0, 300) };
  },

  // An auth provider with its type misspelled ("trusted_network").
  async misspellAuthProvider(ctx: VerbContext): Promise<{ placed: boolean }> {
    return { placed: (await placeFiles(ctx, [['config-configuration-auth-provider-typo', 'configuration.yaml']])).placed };
  },

  // The dashboard, freshly loaded: recovery mode's card, and Home Assistant's
  // own flag for it.
  async recoveryModeShown(ctx: VerbContext): Promise<{ card: boolean; recoveryMode: boolean }> {
    await goto(ctx, '/', 'Open the dashboard');
    const seen = await until<{ card: boolean; recoveryMode: boolean }>(
      ctx,
      `(ha) => {
        const hass = document.querySelector('home-assistant').hass;
        const card = ha.deepAll('ha-card').filter(ha.visible).some((c) => (${DEEP_TEXT})(c).includes('Recovery mode activated'));
        return { done: card, card, recoveryMode: !!(hass && hass.config && hass.config.recovery_mode) };
      }`,
      'Look for "Recovery mode activated"',
      20_000,
    );
    await capture(ctx, 'The dashboard');
    return { card: seen.data?.card === true, recoveryMode: seen.data?.recoveryMode === true };
  },

  // Recovery mode's own advice: "Take a look at the error log to see what went
  // wrong." What the logs say is noted; a later step judges it, once the home
  // is back to normal.
  //
  // In recovery mode Settings > System > Logs is not there (the page sends
  // you to the dashboard): the card shows the raw log itself. Nothing here
  // may fail the step: the restore after it is what brings the home back, so
  // the scenario must reach it whatever the logs say.
  async readLogsForWhatWentWrong(ctx: VerbContext): Promise<{ read: boolean; lines: number; entries: number }> {
    let read = false;
    let text = '';
    let entries: string[] = [];
    let logsPage = '';
    try {
      await goto(ctx, '/', 'Open the dashboard');
      const log = await until<{ text: string; lines: number }>(
        ctx,
        `(ha) => {
          const card = ha.deepAll('error-log-card').find(ha.visible);
          const text = card ? (${DEEP_TEXT})(card) : '';
          // Loaded once the placeholder bars give way to log lines (timestamps).
          const lines = (text.match(/\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2}/g) || []).length;
          return { done: lines > 0, text, lines };
        }`,
        'Read the raw log on the recovery mode card',
        30_000,
      );
      await capture(ctx, 'The log on the recovery mode card');
      read = log.satisfied;
      text = log.data?.text ?? '';
      // And Settings > System > Logs, the list of logged errors.
      await systemPageByClicking(ctx, 'Logs');
      const list = await until<{ entries: string[]; shown: string }>(
        ctx,
        `(ha) => {
          const card = ha.deepAll('${LOG_CARD}')[0];
          const entries = card ? ha.deepAll('ha-list-item', card).filter(ha.visible).map((i) => ha.text(i)) : [];
          const shown = card ? (${DEEP_TEXT})(card).replace(/\\s+/g, ' ').trim() : '';
          return { done: !!card && !ha.deepAll('ha-spinner', card).some(ha.visible), entries: entries.slice(0, 40), shown: shown.slice(0, 300) };
        }`,
        'Read the logged errors',
        15_000,
      );
      await capture(ctx, 'Settings > System > Logs');
      entries = list.data?.entries ?? [];
      logsPage = list.data?.shown ?? '';
    } catch {
      // Reported below as what was (not) seen; the restore must still run.
    }
    const all = `${text}\n${entries.join('\n')}`;
    ctx.state.set('recoveryLogs', JSON.stringify({
      read,
      namesFile: all.includes('configuration.yaml'),
      namesProblem: /trusted_network|auth provider|Activating recovery mode|failed to initialize/i.test(all),
      // What the person saw: the card's log (it stays a loading placeholder
      // while the new log is empty) and the Logs page.
      excerpt: `card: ${text.replace(/\s+/g, ' ').trim().slice(0, 200)} | logs page: ${logsPage}`,
    }));
    return { read, lines: (text.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/g) || []).length, entries: entries.length };
  },

  // Settings > System > Backups, reached by clicking (see
  // systemPageByClicking), the manual backups, the named backup > Restore
  // Home Assistant, confirmed; Home Assistant goes and comes back.
  async restoreByClicking(ctx: VerbContext, body?: { name?: string }): Promise<{ opened: boolean; wentAway: boolean; cameBack: boolean }> {
    const { name: base } = need('restoreByClicking', body, 'name');
    const name = remembered(ctx, `backup:${base}`, `backup "${base}"`);
    await systemPageByClicking(ctx, 'Backups');
    const manual = target('ha-list-item-button, ha-md-list-item, ha-list-item', { textIncludes: 'manual backup', within: BACKUP_OVERVIEW });
    await waitFor(ctx, manual, 'Wait for Backups', 20_000);
    await press(ctx, manual, 'Open the manual backups');
    const row = target('.mdc-data-table__row', { textIncludes: name, within: 'ha-config-backup-backups' });
    const opened = await appears(ctx, row, `Look for "${name}"`, 20_000);
    if (!opened) return { opened, wentAway: false, cameBack: false };
    await press(ctx, row, `Open "${name}"`);
    await waitFor(ctx, target('ha-backup-details-summary', { within: BACKUP_DETAILS }), 'Wait for the backup to load', 20_000);
    await press(ctx, target('ha-checkbox#homeassistant', { within: 'ha-backup-details-restore' }), 'Choose to restore Home Assistant (settings and history)');
    await press(ctx, target('ha-button', { text: 'Restore', within: 'ha-backup-details-restore' }), 'Press Restore');
    const confirm = target('ha-button[slot="primaryAction"]', { text: 'Restore', within: 'ha-dialog-restore-backup' });
    await waitFor(ctx, confirm, 'Wait for "Restore backup"', 15_000);
    await press(ctx, confirm, 'Confirm Restore');
    const gone = await until(ctx, `() => { const r = document.querySelector('home-assistant'); return { done: !!(r && r.hass && r.hass.connected === false) }; }`, 'Wait for Home Assistant to stop', 60_000);
    // Restoring a small backup and starting again takes well under a minute;
    // 240 s leaves room for a host running other instances.
    const back = await until(ctx, USABLE, 'Wait for Home Assistant to start again', 240_000);
    await capture(ctx, 'Home Assistant after the restore');
    return { opened, wentAway: gone.satisfied, cameBack: back.satisfied };
  },

  async recoveryLogsNamedProblem(ctx: VerbContext): Promise<{ read: boolean; namesProblem: boolean; namesFile: boolean; excerpt: string }> {
    return JSON.parse(remembered(ctx, 'recoveryLogs', 'look at the logs in recovery mode')) as { read: boolean; namesProblem: boolean; namesFile: boolean; excerpt: string };
  },

  async runningNormally(ctx: VerbContext): Promise<{ recoveryMode: boolean; normal: boolean }> {
    await goto(ctx, '/', 'Open the dashboard');
    const seen = await until<{ recoveryMode: boolean }>(ctx, `(ha) => { const s = (${USABLE})(ha); const hass = document.querySelector('home-assistant').hass; return { done: s.done, recoveryMode: !!(hass && hass.config && hass.config.recovery_mode) }; }`, 'Read how Home Assistant is running', 30_000);
    await capture(ctx, 'The dashboard');
    return { recoveryMode: seen.data?.recoveryMode === true, normal: seen.satisfied && seen.data?.recoveryMode === false };
  },

  // --- Trusted networks ------------------------------------------------------------

  // configuration.yaml with trusted networks as a second (`after`) or first
  // (`before`) auth provider; auth providers load only at startup, so Home
  // Assistant restarts.
  async trustHomeNetwork(ctx: VerbContext, body?: { order?: string }): Promise<{ placed: boolean; restarted: boolean }> {
    const { order } = need('trustHomeNetwork', body, 'order');
    if (order !== 'after' && order !== 'before') throw new Error(`Trusted networks go "after" or "before" the homeassistant provider, not "${order}"`);
    const fixtureName = order === 'after' ? 'config-configuration-fresh-trusted-second' : 'config-configuration-fresh-trusted-first';
    const { placed } = await placeFiles(ctx, [[fixtureName, 'configuration.yaml']]);
    const restart = await home.restart(ctx);
    return { placed, restarted: restart.cameBack };
  },

  // Profile > Log out, confirmed; then whatever Home Assistant shows next, as
  // a person at the same browser on the home network sees it. With trusted
  // networks first and one user, Home Assistant signs them straight back in:
  // the sign-in page only passes by (`sawSignIn`).
  async signOutAndComeBack(ctx: VerbContext): Promise<SignInPage & { sawSignIn: boolean; fresh: boolean }> {
    await goto(ctx, '/profile', 'Open your profile');
    const before = await read<{ origin: number }>(ctx, '() => ({ origin: performance.timeOrigin })', 'Note the page before');
    const logOut = target('ha-button', { text: 'Log out', within: 'ha-profile-dashboard' });
    await waitFor(ctx, logOut, 'Wait for the Log out button', 20_000);
    await press(ctx, logOut, 'Press Log out');
    const confirm = target('ha-button[slot="primaryAction"]', { text: 'Log out', within: CONFIRM });
    await waitFor(ctx, confirm, 'Wait for "Log out?"');
    await press(ctx, confirm, 'Confirm Log out');
    const watch = await until<SignInPage & { fresh: boolean }>(
      ctx,
      // Done on a page loaded after the log out (a new document): the
      // sign-in form, or the app again when Home Assistant let them straight in.
      `(ha) => { const p = (${SIGN_IN_PAGE})(ha); const fresh = performance.timeOrigin !== ${before.origin}; return { ...p, fresh, done: fresh && (p.password || p.userPicker || (p.app && !p.onAuth)), sawAuthNow: p.onAuth }; }`,
      'Wait for what Home Assistant shows after logging out',
      30_000,
      ['sawAuthNow'],
    );
    // The other ways to log in ("Or log in with") draw a moment after the form.
    if (watch.data?.password) {
      const offered = await until<{ offered: string[] }>(ctx, `(ha) => { const p = (${SIGN_IN_PAGE})(ha); return { offered: p.offered, done: p.offered.length > 0 }; }`, 'Wait for the other ways to log in', 5_000);
      watch.data.offered = offered.data?.offered ?? [];
    }
    await capture(ctx, 'After logging out');
    const page = watch.data ?? { onAuth: false, password: false, userPicker: false, offered: [], app: false, user: null, fresh: false };
    const result = { ...page, sawSignIn: watch.ever.sawAuthNow === true || page.onAuth === true };
    ctx.state.set('afterLogOut', JSON.stringify(result));
    return result;
  },

  async afterLogOut(ctx: VerbContext): Promise<{ askedForPassword: boolean; offersHomeNetwork: boolean; askedWhichUser: boolean; signedInWithoutAsking: boolean; offered: string }> {
    const page = JSON.parse(remembered(ctx, 'afterLogOut', 'log out')) as SignInPage & { sawSignIn: boolean; fresh: boolean };
    return {
      askedForPassword: page.password,
      offersHomeNetwork: page.offered.includes(TRUSTED_NAME),
      askedWhichUser: page.userPicker && !page.password,
      // The watch ended on a page loaded after the log out, so the app here was
      // reached again without anyone typing anything.
      signedInWithoutAsking: page.fresh && page.app && !page.onAuth && !page.password && !page.userPicker,
      offered: page.offered.join(', '),
    };
  },

  // On the sign-in page: Trusted Networks (picked from "Or log in with" when
  // it is not the first way offered), then the user by name if Home Assistant
  // asks which one, then Log in.
  async signInFromHomeNetwork(ctx: VerbContext, body?: { name?: string }): Promise<{ signedIn: boolean; user: string | null; picked: boolean }> {
    const { name } = need('signInFromHomeNetwork', body, 'name');
    const now = await read<SignInPage>(ctx, SIGN_IN_PAGE, 'Read the sign-in page');
    if (now.password) await press(ctx, target('ha-list-item, ha-list-item-button', { text: TRUSTED_NAME, within: PICK_PROVIDER }), 'Choose to log in with Trusted Networks');
    const form = await until<SignInPage>(ctx, `(ha) => { const p = (${SIGN_IN_PAGE})(ha); return { ...p, done: p.userPicker || p.app }; }`, 'Wait for the trusted networks sign-in', 15_000);
    let picked = false;
    if (form.data?.userPicker) {
      const mark = `user-${runTag()}`;
      const found = await read<{ radio: boolean; select: boolean }>(
        ctx,
        `(ha) => {
          const flow = ha.deepAll('${AUTH_FLOW}').find(ha.visible);
          // 2026.11 draws a few users as ha-radio-option rows of a radio group.
          const option = flow ? ha.deepAll('ha-radio-option', flow).filter(ha.visible).find((o) => (${DEEP_TEXT})(o).includes(${JSON.stringify(name)})) : null;
          if (option) { option.setAttribute('data-bdd-mark', ${JSON.stringify(mark)}); return { radio: true, select: false }; }
          const field = flow ? ha.deepAll('ha-select', flow)[0] : null;
          if (field) field.setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
          return { radio: false, select: !!field };
        }`,
        `Find ${name} among the users`,
      );
      if (found.radio) {
        await press(ctx, target(`[data-bdd-mark="${mark}"]`), `Choose ${name}`);
      } else if (found.select) {
        await press(ctx, target('ha-picker-field, ha-select', { within: `[data-bdd-mark="${mark}"]` }), 'Open the user list');
        await press(ctx, target('ha-dropdown-item, ha-list-item, mwc-list-item, ha-md-select-option', { textIncludes: name }), `Choose ${name}`);
      } else {
        throw new Error(`The sign-in page asks which user, but offers no "${name}"`);
      }
      await press(ctx, target('ha-button, mwc-button', { text: 'Log in', within: AUTH_FLOW }), 'Press Log in');
      picked = true;
    }
    const done = await until<SignInPage>(ctx, `(ha) => { const p = (${SIGN_IN_PAGE})(ha); return { ...p, done: p.app && !p.onAuth }; }`, 'Wait for the dashboard', 20_000);
    await capture(ctx, 'Signed in from the home network');
    return { signedIn: done.satisfied, user: done.data?.user ?? null, picked };
  },

  async addSecondPerson(ctx: VerbContext, body?: { name?: string }): Promise<{ added: boolean }> {
    const { name } = need('addSecondPerson', body, 'name');
    return { added: (await addUser(ctx, name, false)).added };
  },

  async putFreshConfigBack(ctx: VerbContext): Promise<{ placed: boolean; downloaderRemoved: boolean; restarted: boolean }> {
    const placed = (await placeConfigFile(ctx, 'config-configuration-fresh', 'configuration.yaml')).placed;
    const downloaderRemoved = await removeDownloader(ctx);
    const restart = await home.restart(ctx);
    return { placed, downloaderRemoved, restarted: restart.cameBack };
  },

  // --- Backups with and without history ---------------------------------------

  async gridFrom(ctx: VerbContext, body?: { meter?: string }): Promise<{ cleared: boolean; saved: boolean }> {
    const { meter } = need('gridFrom', body, 'meter');
    const cleared = (await energy.clearAll(ctx)).cleared;
    return { cleared, saved: (await energy.addGrid(ctx, { meter })).saved };
  },

  // Backup now > Manual backup with History switched off, named per run; noted
  // for the backup steps (backups.ts) under its plain name.
  async backupWithoutHistory(ctx: VerbContext, body?: { name?: string }): Promise<{ made: boolean; historyOff: boolean }> {
    const { name: base } = need('backupWithoutHistory', body, 'name');
    const name = `${base} ${runTag()}`;
    const made = await backupWithoutHistory(ctx, name);
    ctx.state.set(`backup:${base}`, name);
    ctx.state.set('backup', name);
    return { made: made.listed, historyOff: made.historyOff };
  },

  // Back at the old home (the `ready` instance this browser signed in to):
  // a backup with the default data, settings and history, downloaded.
  async oldHomeBackupWithHistory(ctx: VerbContext, body?: { name?: string }): Promise<{ made: boolean; downloaded: boolean }> {
    const { name } = need('oldHomeBackupWithHistory', body, 'name');
    await useSlot(ctx, 'ready');
    const made = (await backups.haveBackupNamed(ctx, { name })).made;
    const downloaded = (await backups.download(ctx)).started;
    return { made, downloaded };
  },

  // On the new hardware again: Backups > Upload backup with the file the
  // browser downloaded last.
  async uploadToNewHardware(ctx: VerbContext): Promise<{ uploaded: boolean }> {
    await useSlot(ctx, 'onboarding');
    return { uploaded: (await fixture.uploadDownloadedBackup(ctx)).uploaded };
  },

  // The backup's page > Restore Home Assistant (its settings, and history when
  // it has it), confirmed. The restored accounts are the old home's, which
  // never saw this browser's sign-in, so Home Assistant may ask to sign in
  // again afterwards: the old home's owner does.
  async restoreAndSignIn(ctx: VerbContext): Promise<{ restored: boolean; signedIn: boolean }> {
    const name = remembered(ctx, 'backup', 'backup');
    await goto(ctx, '/config/backup/backups', 'Open the backup list');
    await press(ctx, target('.mdc-data-table__row', { textIncludes: name, within: 'ha-config-backup-backups' }), `Open "${name}"`, 20_000);
    await waitFor(ctx, target('ha-backup-details-summary', { within: BACKUP_DETAILS }), 'Wait for the backup to load', 20_000);
    await press(ctx, target('ha-checkbox#homeassistant', { within: 'ha-backup-details-restore' }), 'Choose to restore Home Assistant');
    await press(ctx, target('ha-button', { text: 'Restore', within: 'ha-backup-details-restore' }), 'Press Restore');
    const confirm = target('ha-button[slot="primaryAction"]', { text: 'Restore', within: 'ha-dialog-restore-backup' });
    await waitFor(ctx, confirm, 'Wait for "Restore backup"', 15_000);
    await press(ctx, confirm, 'Confirm Restore');
    await until(ctx, `() => { const r = document.querySelector('home-assistant'); return { done: !!(r && r.hass && r.hass.connected === false) }; }`, 'Wait for Home Assistant to stop', 60_000);
    // A small backup restores and starts again in well under a minute; 240 s
    // leaves room for a host running other instances.
    const back = await until<{ signIn: boolean }>(ctx, `(ha) => { const u = (${USABLE})(ha); const signIn = ha.deepAll('input[name="username"]').some(ha.visible); return { done: u.done || signIn, signIn }; }`, 'Wait for Home Assistant to start again', 240_000);
    await capture(ctx, 'After the restore');
    let signedIn = back.satisfied && !back.data?.signIn;
    if (back.data?.signIn) signedIn = (await home.signIn(ctx, { as: 'owner' })).signedIn;
    return { restored: back.satisfied, signedIn };
  },

  // The Energy dashboard for yesterday, a whole seeded day on the old home.
  async energyYesterday(ctx: VerbContext, body?: { meter?: string; expect?: string }): Promise<{ total: number | null; bars: number | null; empty: boolean; whole: boolean }> {
    const { meter } = need('energyYesterday', body, 'meter');
    await energy.openDashboard(ctx, { period: 'yesterday' });
    const shown = await energyShown(ctx, meter);
    // The fixture seeds 12 kWh every whole day (scripts/ha-fixture.mjs).
    const value = shown.total ?? shown.bars;
    return { total: shown.total, bars: shown.bars, empty: value === null || value === 0, whole: value !== null && Math.abs(value - 12) < 0.05 };
  },

  // The old home's energy settings cleared and both backups deleted there.
  async cleanUpOldHome(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ cleared: boolean; deleted: boolean }> {
    const { first, second } = need('cleanUpOldHome', body, 'first', 'second');
    await useSlot(ctx, 'ready');
    const cleared = (await energy.clearAll(ctx)).cleared;
    const one = (await backups.delete(ctx, { name: first })).deleted;
    const two = (await backups.delete(ctx, { name: second })).deleted;
    return { cleared, deleted: one && two };
  },

  // --- App repositories (Home Assistant OS) ----------------------------------

  // Remove the repository while an app from it is installed: Home Assistant
  // greys Remove out ("In use by installed apps"), so a person cannot press
  // it. If it is offered after all, it is pressed and confirmed, and what
  // happened is reported for the Then to judge.
  async tryRemoveRepository(ctx: VerbContext, body?: { repository?: string }): Promise<{ listed: boolean; offered: boolean; tooltip: string; removed: boolean; error: string | null }> {
    const { repository } = need('tryRemoveRepository', body, 'repository');
    if (repository !== FORGE_REPOSITORY) throw new Error(`Only the suite's forge repository "${FORGE_REPOSITORY}" can be removed here, not "${repository}"`);
    const shown = forgeShown(ctx, FORGE_REPOSITORY);
    const mark = await repositoryRowMark(ctx, shown);
    if (!mark) return { listed: false, offered: false, tooltip: '', removed: false, error: null };
    const control = await removeControl(ctx, mark);
    ctx.state.set('removeTooltip', control.tooltip);
    ctx.state.set('removeOffered', String(control.enabled));
    if (!control.enabled) return { listed: true, offered: false, tooltip: control.tooltip, removed: false, error: null };
    const outcome = await removeMarkedRepository(ctx, mark, shown);
    return { listed: true, offered: true, tooltip: control.tooltip, removed: outcome.gone, error: outcome.error };
  },

  async removeRepository(ctx: VerbContext, body?: { repository?: string }): Promise<{ offered: boolean; removed: boolean; error: string | null }> {
    const { repository } = need('removeRepository', body, 'repository');
    if (repository !== FORGE_REPOSITORY) throw new Error(`Only the suite's forge repository "${FORGE_REPOSITORY}" can be removed here, not "${repository}"`);
    const shown = forgeShown(ctx, FORGE_REPOSITORY);
    const mark = await repositoryRowMark(ctx, shown);
    if (!mark) throw new Error(`"${shown}" is not in the list of app repositories`);
    const control = await removeControl(ctx, mark);
    if (!control.enabled) return { offered: false, removed: false, error: null };
    const outcome = await removeMarkedRepository(ctx, mark, shown);
    return { offered: true, removed: outcome.gone, error: outcome.error };
  },

  async repositoryRemovalRefused(ctx: VerbContext): Promise<{ notOffered: boolean; saysInUse: boolean; tooltip: string }> {
    const tooltip = String(ctx.state.get('removeTooltip') ?? '');
    return { notOffered: ctx.state.get('removeOffered') === 'false', saysInUse: /In use by installed apps/.test(tooltip), tooltip };
  },

  async repositoryGone(ctx: VerbContext, body?: { repository?: string }): Promise<{ gone: boolean }> {
    const { repository } = need('repositoryGone', body, 'repository');
    return { gone: (await repositoryRowMark(ctx, forgeShown(ctx, repository))) === null };
  },

  // The store, searched for the app by name: no card for it. The store must
  // have drawn first (the official apps), so an empty page is not taken for
  // an answer.
  async appNotInStore(ctx: VerbContext, body?: { app?: string }): Promise<{ storeShown: boolean; absent: boolean }> {
    const { app } = need('appNotInStore', body, 'app');
    if (app !== FORGE_APP) throw new Error(`Only "${FORGE_APP}" (the suite's forge) is checked here, not "${app}"`);
    const shown = forgeShown(ctx, FORGE_APP);
    await goto(ctx, '/config/apps/available', 'Open the app store');
    const storeShown = await appears(ctx, target('supervisor-apps-card-content', { within: STORE }), 'Wait for the app store', 30_000);
    await type(ctx, target('input', { within: STORE }), shown, `Search for "${shown}"`);
    const absent = !(await appears(ctx, target('supervisor-apps-card-content', { textIncludes: shown, within: STORE }), `Look for "${shown}"`, ABSENT_AFTER_MS));
    await capture(ctx, 'The store, searched');
    return { storeShown, absent };
  },
  // --- Packages ---------------------------------------------------------------

  // configuration.yaml with a toggle helper of its own, loaded by reloading
  // the toggle helpers, as a person does after editing the file.
  async keepToggleInYaml(ctx: VerbContext, body?: { helper?: string }): Promise<{ placed: boolean; reloaded: boolean; listed: boolean }> {
    if (body?.helper !== NIGHT_MODE) throw new Error(`The YAML toggle in the corpus is "${NIGHT_MODE}", not "${String(body?.helper)}"`);
    const { placed } = await placeFiles(ctx, [['config-configuration-night-mode', 'configuration.yaml']]);
    const reloaded = await reloadFromTools(ctx, 'Input booleans');
    return { placed, reloaded, listed: await listed(ctx, HELPER_LIST, NIGHT_MODE, 10_000) };
  },

  async addClashingPackage(ctx: VerbContext): Promise<{ placed: boolean }> {
    return { placed: (await placeConfigFile(ctx, 'config-configuration-package-clash', 'configuration.yaml')).placed };
  },

  async givePackageOwnKey(ctx: VerbContext): Promise<{ placed: boolean }> {
    return { placed: (await placeConfigFile(ctx, 'config-configuration-package-own-key', 'configuration.yaml')).placed };
  },

  // HA reports a package that repeats a key of configuration.yaml as a
  // warning naming the package and the integration; the check still passes.
  async packageClashShown(ctx: VerbContext, body?: { package?: string }): Promise<{ passed: boolean; warned: boolean; namesPackage: boolean; namesIntegration: boolean; saysDuplicate: boolean; warning: string; errors: string }> {
    const { package: pack } = need('packageClashShown', body, 'package');
    const check = await checkShown(ctx);
    return {
      passed: !check.invalid && /will not prevent/.test(check.headline),
      warned: check.warnings !== '',
      namesPackage: check.warnings.includes(`package '${pack}'`),
      namesIntegration: check.warnings.includes("integration 'input_boolean'"),
      saysDuplicate: /duplicate key/.test(check.warnings),
      warning: check.warnings.slice(0, 300),
      errors: check.errors.slice(0, 300),
    };
  },

  async reloadToggles(ctx: VerbContext): Promise<{ reloaded: boolean }> {
    return { reloaded: await reloadFromTools(ctx, 'Input booleans') };
  },

  async helpersListed(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ first: boolean; second: boolean }> {
    const { first, second } = need('helpersListed', body, 'first', 'second');
    return { first: await listed(ctx, HELPER_LIST, first, 10_000), second: await listed(ctx, HELPER_LIST, second, 10_000) };
  },

  async helperNotListed(ctx: VerbContext, body?: { helper?: string }): Promise<{ absent: boolean }> {
    const { helper } = need('helperNotListed', body, 'helper');
    return { absent: !(await listed(ctx, HELPER_LIST, helper, ABSENT_AFTER_MS)) };
  },

  // The fixture's own configuration.yaml back, the toggles reloaded (which
  // also takes the YAML helpers out of the entity registry), Downloader gone.
  async putPackagesBack(ctx: VerbContext): Promise<{ placed: boolean; reloaded: boolean; downloaderRemoved: boolean }> {
    const placed = (await placeConfigFile(ctx, 'config-configuration-seeded', 'configuration.yaml')).placed;
    const reloaded = await reloadFromTools(ctx, 'Input booleans');
    return { placed, reloaded, downloaderRemoved: await removeDownloader(ctx) };
  },

  // --- Secrets ----------------------------------------------------------------

  // Two hand-written automations in automations.yaml, neither using secrets
  // yet, loaded; the porch one opens in the editor, the baseline.
  async haveTwoYamlAutomations(ctx: VerbContext): Promise<{ placed: boolean; reloaded: boolean; porch: boolean; garage: boolean }> {
    const { placed } = await placeFiles(ctx, [['config-automations-porch-and-garage', 'automations.yaml']]);
    const reloaded = await reloadFromTools(ctx, 'Automations');
    const porch = (await automationShown(ctx, 'Porch light at dusk', 15_000)).loaded;
    const garage = (await automationShown(ctx, 'Garage code reminder', 15_000)).loaded;
    return { placed, reloaded, porch, garage };
  },

  async useSecretInAutomations(ctx: VerbContext): Promise<{ placed: boolean; reloaded: boolean }> {
    const { placed } = await placeFiles(ctx, [
      ['config-secrets-garage-code', 'secrets.yaml'],
      ['config-automations-porch-and-garage-secret', 'automations.yaml'],
    ]);
    return { placed, reloaded: await reloadFromTools(ctx, 'Automations') };
  },

  async moveSecretAutomationToOwnFile(ctx: VerbContext): Promise<{ placed: boolean; reloaded: boolean }> {
    const { placed } = await placeFiles(ctx, [
      ['config-automations-garage-secret', 'automations_secret.yaml'],
      ['config-automations-porch', 'automations.yaml'],
      ['config-configuration-automations-secret-file', 'configuration.yaml'],
    ]);
    return { placed, reloaded: await reloadFromTools(ctx, 'Automations') };
  },

  async openYamlAutomation(ctx: VerbContext, body?: { automation?: string }): Promise<{ editor: boolean; readOnly: boolean; loadError: boolean; loadedCleanly: boolean; error: string | null; notice: string | null }> {
    const { automation } = need('openYamlAutomation', body, 'automation');
    yamlAutomationId(automation);
    const opened = await openFromList(ctx, automation);
    return { ...opened, loadError: opened.error !== null, loadedCleanly: opened.error === null && (opened.editor || opened.readOnly) };
  },

  // Both automations back in automations.yaml without the secret, the
  // fixture's configuration.yaml back, then each deleted in its editor (HA
  // takes it out of the file and forgets the entity); secrets.yaml and the
  // second file emptied; Downloader removed.
  async takeOutYamlAutomations(ctx: VerbContext): Promise<{ placed: boolean; reloaded: boolean; deleted: boolean; downloaderRemoved: boolean }> {
    const { placed } = await placeFiles(ctx, [
      ['config-configuration-seeded', 'configuration.yaml'],
      ['config-automations-porch-and-garage', 'automations.yaml'],
      ['config-secrets-none', 'secrets.yaml'],
      ['config-automations-none', 'automations_secret.yaml'],
    ]);
    const reloaded = await reloadFromTools(ctx, 'Automations');
    let deleted = true;
    for (const id of Object.values(YAML_AUTOMATIONS)) {
      await goto(ctx, `/config/automation/edit/${id}`, `Open ${id}`);
      await waitFor(ctx, target('ha-automation-editor'), 'Wait for the automation editor', 20_000);
      deleted = (await automations.remove(ctx)).removed && deleted;
    }
    return { placed, reloaded, deleted, downloaderRemoved: await removeDownloader(ctx) };
  },

  async yamlAutomationsGone(ctx: VerbContext): Promise<{ porch: boolean; garage: boolean }> {
    const porch = await automationShown(ctx, 'Porch light at dusk', 2_000);
    const garage = await automationShown(ctx, 'Garage code reminder', 2_000);
    return { porch: !porch.listed && porch.state === null, garage: !garage.listed && garage.state === null };
  },

  // --- Reloading from a dashboard -------------------------------------------

  // A dashboard (Settings > Dashboards, made per run) with two buttons: one
  // that performs "Reload all configuration", one that presses the "Reload
  // request" button an automation listens to. Filled in through the Raw
  // configuration editor. Its address is exported for the household member.
  async reloadDashboard(ctx: VerbContext, body?: { dashboard?: string }): Promise<{ title: string; path: string; made: boolean }> {
    const { dashboard } = need('reloadDashboard', body, 'dashboard');
    const known = await addDashboard(ctx, dashboard, 'New dashboard from scratch');
    await setDashboardYaml(ctx, dashboard, RELOAD_DASHBOARD_YAML);
    const made = await appears(ctx, target('hui-button-card', { textIncludes: RELOAD_ALL_BUTTON }), 'Wait for the buttons', 15_000);
    return { title: known.title, path: known.path, made };
  },

  async addReloadProof(ctx: VerbContext, body?: { helper?: string }): Promise<{ placed: boolean; notYetLoaded: boolean }> {
    const { helper } = need('addReloadProof', body, 'helper');
    const fixture = proofFixture(helper);
    const { placed } = await placeFiles(ctx, [[fixture, 'configuration.yaml']]);
    return { placed, notYetLoaded: !(await entityExists(ctx, helper, false, 2_000)).exists };
  },

  // Press a button on the dashboard by the name it shows; any message Home
  // Assistant pops up within the next seconds is noted (a refusal arrives as
  // a toast, "Failed to perform the action ...").
  async pressDashboardButton(ctx: VerbContext, body?: { path?: string; button?: string }): Promise<{ pressed: boolean; toasts: string }> {
    const { path, button } = need('pressDashboardButton', body, 'path', 'button');
    await goto(ctx, path, 'Open the dashboard');
    await waitFor(ctx, target('hui-button-card', { textIncludes: button }), `Wait for "${button}"`, 20_000);
    const mark = `button-${runTag()}`;
    if ((await markOne(ctx, 'hui-button-card', button, mark)) !== 1) throw new Error(`Expected one button "${button}" on the dashboard`);
    await press(ctx, target('ha-card', { within: `[data-bdd-mark="${mark}"]` }), `Press "${button}"`);
    // A refusal comes back within a second; three leave room for a loaded host.
    const watch = await until<{ toasts: string[] }>(ctx, `(ha) => { const toasts = (${TOASTS})(ha); return { done: toasts.length > 0, toasts }; }`, 'Watch for a message', 3_000);
    await capture(ctx, `After pressing "${button}"`);
    const toasts = (watch.data?.toasts ?? []).join(' | ');
    ctx.state.set('lastToasts', toasts);
    return { pressed: true, toasts };
  },

  async toldReloadFailed(ctx: VerbContext): Promise<{ failed: boolean; namesAction: boolean; unauthorized: boolean; toasts: string }> {
    const toasts = String(ctx.state.get('lastToasts') ?? '');
    return {
      failed: /Failed to perform the action/.test(toasts),
      namesAction: /homeassistant[./]reload_all/.test(toasts),
      unauthorized: /Unauthorized/i.test(toasts),
      toasts,
    };
  },

  async helperInHomeAssistant(ctx: VerbContext, body?: { helper?: string; expect?: string }): Promise<{ exists: boolean; absent: boolean; state: string | null }> {
    const { helper } = need('helperInHomeAssistant', body, 'helper');
    const want = body?.expect !== 'absent';
    // An automation's reload lands a moment after the press that asked for it.
    const seen = await entityExists(ctx, helper, want, want ? 15_000 : ABSENT_AFTER_MS);
    return { ...seen, absent: !seen.exists };
  },

  async putReloadConfigurationBack(ctx: VerbContext): Promise<{ placed: boolean; reloaded: boolean; downloaderRemoved: boolean }> {
    const placed = (await placeConfigFile(ctx, 'config-configuration-seeded', 'configuration.yaml')).placed;
    const reloaded = await reloadFromTools(ctx, 'All YAML configuration');
    return { placed, reloaded, downloaderRemoved: await removeDownloader(ctx) };
  },

  // --- Passwords and sessions -------------------------------------------------

  // The new household account's sign-in, handed privately to the scenario's
  // other device (login.ts made the account in this browser).
  async shareSignIn(ctx: VerbContext): Promise<{ shared: boolean }> {
    ctx.exportPrivate('accountUsername', remembered(ctx, 'householdUsername', 'household account'));
    ctx.exportPrivate('accountPassword', remembered(ctx, 'householdPasswordValue', 'household account'));
    return { shared: true };
  },

  // A second browser (the kitchen tablet) signs in to that account.
  async signInOnTablet(ctx: VerbContext, body?: { username?: string; password?: string }): Promise<{ signedIn: boolean; user: string | null }> {
    const { username, password } = need('signInOnTablet', body, 'username', 'password');
    await useSlot(ctx, 'ready');
    await goto(ctx, '/', 'Open Home Assistant on the tablet');
    const where = await until<{ signedIn: boolean; onSignIn: boolean; user: string | null }>(ctx, SIGNED_IN_OR_ASKED, 'Who is signed in on the tablet?', 20_000);
    if (where.data?.signedIn) await signOutHere(ctx);
    const signedIn = await signInAs(ctx, username, password);
    const who = await until<{ user: string | null }>(ctx, SIGNED_IN_OR_ASKED, 'Read who is signed in', 10_000);
    return { signedIn, user: who.data?.user ?? null };
  },

  // Profile > Security > Change password, then HA's question "Do you want to
  // log out from all devices?", answered `answer` (Yes or No). The new
  // password is exported privately for the tablet.
  async changePasswordAnswering(ctx: VerbContext, body?: { answer?: string }): Promise<{ changed: boolean; asked: boolean; question: string; answered: string }> {
    const { answer } = need('changePasswordAnswering', body, 'answer');
    if (answer !== 'Yes' && answer !== 'No') throw new Error(`Answer Yes or No, not "${answer}"`);
    const old = remembered(ctx, 'householdPasswordValue', 'household account');
    const next = `${old.slice(0, 6)}-${runTag()}-${runTag()}`;
    ctx.exportPrivate('newPassword', next);
    await goto(ctx, PROFILE_SECURITY, 'Open Profile > Security');
    const field = (name: string) => target('input', { within: `ha-input[name="${name}"]` });
    await waitFor(ctx, field('currentPassword'), 'Wait for Change password', 20_000);
    await type(ctx, field('currentPassword'), old, 'Enter the current password');
    await type(ctx, field('password'), next, 'Enter a new password');
    await type(ctx, field('passwordConfirm'), next, 'Confirm the new password');
    await press(ctx, target('ha-button', { text: 'Submit', within: 'ha-change-password-card' }), 'Press Submit');
    const asked = await until<{ question: string }>(
      ctx,
      `(ha) => { const d = ha.deepAll('${CONFIRM}').find((x) => x.shadowRoot && ha.deepAll('ha-button', x).some(ha.visible)); const question = d ? (d.shadowRoot.textContent || '').replace(/\\s+/g, ' ').trim() : ''; return { done: /log out/i.test(question), question }; }`,
      'Wait for "Do you want to log out from all devices?"',
      10_000,
    );
    await capture(ctx, 'Home Assistant asks about the other devices');
    if (asked.satisfied) {
      const slot = answer === 'Yes' ? 'primaryAction' : 'secondaryAction';
      await press(ctx, target(`ha-button[slot="${slot}"]`, { within: CONFIRM }), `Answer ${answer}`);
    }
    ctx.state.set('householdOldPasswordValue', old);
    ctx.state.set('householdPasswordValue', next);
    return { changed: true, asked: asked.satisfied, question: asked.data?.question.slice(0, 200) ?? '', answered: answer };
  },

  // Whether this browser has been sent to the sign-in page, watched in place
  // (no reload): Home Assistant closes a signed-out device's connection, and
  // its frontend then shows the sign-in page by itself.
  async askedToSignIn(ctx: VerbContext): Promise<{ askedToSignIn: boolean; signedIn: boolean; user: string | null }> {
    const watch = await until<{ onSignIn: boolean; signedIn: boolean; user: string | null }>(
      ctx,
      `(ha) => { const s = (${SIGNED_IN_OR_ASKED})(ha); return { ...s, done: s.onSignIn }; }`,
      'Wait for the sign-in page',
      30_000,
    );
    await capture(ctx, 'Asked to sign in?');
    return { askedToSignIn: watch.data?.onSignIn === true, signedIn: watch.data?.signedIn === true, user: watch.data?.user ?? null };
  },

  // Still inside Home Assistant as the account, after a fresh load (a
  // revoked sign-in would land on the sign-in page instead).
  async stillSignedInAfterReload(ctx: VerbContext): Promise<{ signedIn: boolean; onSignIn: boolean; user: string | null }> {
    await goto(ctx, '/', 'Open Home Assistant again');
    const watch = await until<{ onSignIn: boolean; signedIn: boolean; user: string | null }>(ctx, SIGNED_IN_OR_ASKED, 'Who is signed in?', 20_000);
    await capture(ctx, 'Still signed in?');
    return { signedIn: watch.data?.signedIn === true, onSignIn: watch.data?.onSignIn === true, user: watch.data?.user ?? null };
  },

  // Profile > Security > Refresh tokens: the one sign-in that is not "Your
  // current session" (the tablet's), its menu > Delete, confirmed.
  async deleteOtherSignIn(ctx: VerbContext): Promise<{ others: number; deleted: boolean; left: number }> {
    await goto(ctx, PROFILE_SECURITY, 'Open Profile > Security');
    await waitFor(ctx, target('ha-list-item-base', { within: TOKENS_CARD }), 'Wait for the refresh tokens', 20_000);
    const mark = `token-${runTag()}`;
    const { others } = await read<{ others: number }>(
      ctx,
      `(ha) => {
        const card = ha.deepAll('${TOKENS_CARD}')[0];
        const rows = card ? ha.deepAll('ha-list-item-base', card).filter(ha.visible) : [];
        const others = rows.filter((r) => !r.querySelector('.current-session'));
        if (others.length === 1) others[0].setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
        return { others: others.length };
      }`,
      'Find the sign-in that is not this one',
    );
    if (others !== 1) throw new Error(`Expected one other sign-in on the account, found ${others}`);
    await press(ctx, target('ha-icon-button', { within: `[data-bdd-mark="${mark}"]` }), 'Open its menu');
    await press(ctx, target('ha-dropdown-item', { text: 'Delete', within: `[data-bdd-mark="${mark}"]` }), 'Choose Delete');
    const confirm = target('ha-button[slot="primaryAction"]', { within: CONFIRM });
    await waitFor(ctx, confirm, 'Wait for "Delete refresh token?"');
    await press(ctx, confirm, 'Confirm the delete');
    const after = await until<{ left: number }>(
      ctx,
      `(ha) => { const card = ha.deepAll('${TOKENS_CARD}')[0]; const rows = card ? ha.deepAll('ha-list-item-base', card).filter(ha.visible) : []; const left = rows.filter((r) => !r.querySelector('.current-session')).length; return { done: left === 0, left }; }`,
      'Wait for it to leave the list',
      10_000,
    );
    await capture(ctx, 'Refresh tokens');
    return { others, deleted: after.satisfied, left: after.data?.left ?? -1 };
  },

  // --- Alerts -------------------------------------------------------------------

  // configuration.yaml with the "Garage door" toggle and its alert; alerts
  // load only at startup, so Home Assistant restarts. Then a dashboard of the
  // household's (made per run) shows both with their toggles: in Home
  // Assistant an alert is acknowledged by switching it off.
  async haveGarageAlert(ctx: VerbContext): Promise<{ placed: boolean; restarted: boolean; alertLoaded: boolean; dashboard: boolean }> {
    const { placed } = await placeFiles(ctx, [['config-configuration-garage-alert', 'configuration.yaml']]);
    const restart = await home.restart(ctx);
    const alertLoaded = (await entityExists(ctx, GARAGE_ALERT, true, 30_000)).exists;
    const known = await addDashboard(ctx, 'Garage', 'New dashboard from scratch');
    await setDashboardYaml(ctx, 'Garage', GARAGE_DASHBOARD_YAML);
    ctx.state.set('garageDashboardPath', known.path);
    // Notifications from an earlier run of this scenario would blur the count.
    await openGarageDashboard(ctx);
    await openDrawer(ctx);
    const before = await read<{ count: number }>(ctx, drawerCount(ALERT_MESSAGE), 'Count the garage notifications already there');
    ctx.state.set('alertNotificationsBefore', String(before.count));
    return { placed, restarted: restart.cameBack, alertLoaded, dashboard: true };
  },

  async flipGarageRow(ctx: VerbContext, body?: { row?: string; to?: string }): Promise<{ row: string; flipped: boolean }> {
    const { row, to } = need('flipGarageRow', body, 'row', 'to');
    if (![GARAGE_DOOR, GARAGE_ALERT].includes(row)) throw new Error(`The garage dashboard shows "${GARAGE_DOOR}" and "${GARAGE_ALERT}", not "${row}"`);
    await openGarageDashboard(ctx);
    await flipRow(ctx, row, `Switch "${row}" ${to}`);
    const seen = await entityExists(ctx, row, true, 5_000);
    // The state lands a moment after the press.
    const settled = await observe<{ state: string | null }>(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((x) => x.attributes && x.attributes.friendly_name === ${JSON.stringify(row)}); return { done: !!s && s.state === ${JSON.stringify(to)}, state: s ? s.state : null }; }`,
      `Wait for "${row}" to be ${to}`,
      10_000,
    );
    return { row, flipped: seen.exists && settled.satisfied };
  },

  // The notification drawer collects one more "Garage door is open" each
  // repeat: watched until there are at least `atLeast` new ones.
  async alertNotificationsRepeat(ctx: VerbContext, body?: { atLeast?: string }): Promise<{ newOnes: number; repeated: boolean }> {
    const atLeast = Number(body?.atLeast ?? '3');
    const before = Number(remembered(ctx, 'alertNotificationsBefore', 'notification count'));
    await openDrawer(ctx);
    // The first goes out at once, then one per repeat: atLeast - 1 repeats,
    // plus slack for a loaded host.
    const watch = await until<{ count: number }>(ctx, `(ha) => { const c = (${drawerCount(ALERT_MESSAGE)})(ha); return { ...c, done: c.count - ${before} >= ${atLeast} }; }`, `Wait for ${atLeast} "${ALERT_MESSAGE}" notifications`, (atLeast + 2) * REPEAT_MS);
    await capture(ctx, 'The notifications');
    const newOnes = (watch.data?.count ?? before) - before;
    ctx.state.set('alertNotificationsSeen', String(watch.data?.count ?? before));
    return { newOnes, repeated: newOnes >= atLeast };
  },

  // Nothing new arrives for longer than two repeat periods.
  async alertQuiet(ctx: VerbContext): Promise<{ quiet: boolean; newOnes: number }> {
    await openDrawer(ctx);
    const start = await read<{ count: number }>(ctx, drawerCount(ALERT_MESSAGE), 'Count the notifications now');
    // A repeat already in flight when the alert was acknowledged may land
    // first; the watch starts from what is there once the press has settled.
    const watch = await until<{ count: number }>(ctx, `(ha) => { const c = (${drawerCount(ALERT_MESSAGE)})(ha); return { ...c, done: c.count > ${start.count} }; }`, 'Watch for another repeat', NO_REPEAT_WATCH_MS);
    await capture(ctx, 'The notifications');
    return { quiet: !watch.satisfied, newOnes: (watch.data?.count ?? start.count) - start.count };
  },

  async doneNotificationShown(ctx: VerbContext): Promise<{ shown: boolean; count: number }> {
    await openDrawer(ctx);
    const watch = await until<{ count: number }>(ctx, `(ha) => { const c = (${drawerCount(DONE_MESSAGE)})(ha); return { ...c, done: c.count > 0 }; }`, `Wait for "${DONE_MESSAGE}"`, 10_000);
    await capture(ctx, 'The notifications');
    return { shown: watch.satisfied, count: watch.data?.count ?? 0 };
  },

  // The fixture's configuration.yaml back, the toggles reloaded (the YAML
  // toggle leaves the entity registry), Downloader removed, then a restart:
  // alerts only leave at startup. The garage notifications go with it, since
  // Home Assistant keeps notifications in memory only.
  async takeAlertOut(ctx: VerbContext): Promise<{ placed: boolean; reloaded: boolean; downloaderRemoved: boolean; restarted: boolean; alertGone: boolean }> {
    const placed = (await placeConfigFile(ctx, 'config-configuration-seeded', 'configuration.yaml')).placed;
    const reloaded = await reloadFromTools(ctx, 'Input booleans');
    const downloaderRemoved = await removeDownloader(ctx);
    const restart = await home.restart(ctx);
    const alertGone = !(await entityExists(ctx, GARAGE_ALERT, false, 30_000)).exists;
    return { placed, reloaded, downloaderRemoved, restarted: restart.cameBack, alertGone };
  },
};

export const verbsMeta = {
  makeTypo: { title: 'Make a typo in configuration.yaml' },
  quickReload: { title: 'Quick reload from the restart menu' },
  reloadRefusedShown: { title: 'Read why the reload failed' },
  tryRestart: { title: 'Ask Home Assistant to restart' },
  restartRefusedShown: { title: 'Read why the restart was refused' },
  notificationPointsToLogs: { title: 'Read a notification and where it links' },
  logsNameTypo: { title: 'Find the typo in the logs' },
  fixTypoAndStartScript: { title: 'Fix the typo and start a long script' },
  restartReadingInterruptions: { title: 'Restart, reading what it interrupts' },
  interruptionListed: { title: 'Check the restart listed the running script' },
  misspellAuthProvider: { title: 'Misspell an auth provider in configuration.yaml' },
  recoveryModeShown: { title: 'Look for recovery mode on the dashboard' },
  readLogsForWhatWentWrong: { title: 'Read the logs in recovery mode' },
  restoreByClicking: { title: 'Restore a backup from Settings > System > Backups' },
  recoveryLogsNamedProblem: { title: 'Check the logs named the problem' },
  runningNormally: { title: 'Check Home Assistant runs normally' },
  trustHomeNetwork: { title: 'Trust the home network in configuration.yaml and restart' },
  signOutAndComeBack: { title: 'Log out and see what Home Assistant shows' },
  afterLogOut: { title: 'Read what the sign-in page asked for' },
  signInFromHomeNetwork: { title: 'Sign in from the home network' },
  addSecondPerson: { title: 'Add a second user who can sign in' },
  putFreshConfigBack: { title: 'Put the original configuration.yaml back and restart' },
  gridFrom: { title: "Set the home's grid consumption meter" },
  backupWithoutHistory: { title: 'Make a backup without history' },
  oldHomeBackupWithHistory: { title: 'Back up the old home with history and download it' },
  uploadToNewHardware: { title: 'Upload the downloaded backup to the new hardware' },
  restoreAndSignIn: { title: 'Restore the backup and sign in again' },
  energyYesterday: { title: "Read yesterday's energy" },
  cleanUpOldHome: { title: "Clear the old home's energy settings and backups" },
  tryRemoveRepository: { title: 'Try to remove an app repository' },
  removeRepository: { title: 'Remove an app repository' },
  repositoryRemovalRefused: { title: 'Read why the repository could not be removed' },
  repositoryGone: { title: 'Check the repository left the list' },
  appNotInStore: { title: 'Check the app left the store' },
  keepToggleInYaml: { title: 'Keep a toggle helper in configuration.yaml' },
  addClashingPackage: { title: 'Add a package whose key clashes with configuration.yaml' },
  givePackageOwnKey: { title: "Give the package's helper a key of its own" },
  packageClashShown: { title: 'Read the package warning in the configuration check' },
  reloadToggles: { title: 'Reload the toggle helpers from Tools > YAML' },
  helpersListed: { title: 'Find both helpers in the helper list' },
  helperNotListed: { title: 'Check a helper is not in the helper list' },
  putPackagesBack: { title: 'Put the original configuration.yaml back' },
  haveTwoYamlAutomations: { title: 'Write two automations into automations.yaml by hand' },
  useSecretInAutomations: { title: 'Use a secret from secrets.yaml in automations.yaml' },
  moveSecretAutomationToOwnFile: { title: 'Move the automation with the secret into a file of its own' },
  openYamlAutomation: { title: 'Open a hand-written automation from the list' },
  takeOutYamlAutomations: { title: 'Take the hand-written automations and the secret out again' },
  yamlAutomationsGone: { title: 'Check the hand-written automations are gone' },
  reloadDashboard: { title: 'Make a dashboard with the reload buttons' },
  addReloadProof: { title: 'Add a toggle to configuration.yaml as proof of a reload' },
  pressDashboardButton: { title: 'Press a button on a dashboard' },
  toldReloadFailed: { title: 'Read the message the press got' },
  helperInHomeAssistant: { title: 'Check a helper is (or is not) in Home Assistant' },
  putReloadConfigurationBack: { title: 'Put the original configuration.yaml back and reload it' },
  shareSignIn: { title: "Hand the account's sign-in to the other device" },
  signInOnTablet: { title: 'Sign in on the kitchen tablet' },
  changePasswordAnswering: { title: 'Change the password and answer the sign-out question' },
  askedToSignIn: { title: 'Check this device was sent to the sign-in page' },
  stillSignedInAfterReload: { title: 'Check this device is still signed in' },
  deleteOtherSignIn: { title: "Delete the other device's sign-in" },
  haveGarageAlert: { title: 'Add the garage alert to configuration.yaml and restart' },
  flipGarageRow: { title: 'Switch a row on the garage dashboard' },
  alertNotificationsRepeat: { title: 'Watch the alert repeat' },
  alertQuiet: { title: 'Watch that the alert stays quiet' },
  doneNotificationShown: { title: 'Look for the done message' },
  takeAlertOut: { title: 'Take the alert out of configuration.yaml again' },
};
