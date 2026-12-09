import type { JsonObject, VerbContext, WebAction } from '@sageox/attest';

import type { HaFraction, HaKey, HaModifier, HaTarget, HaUiAction } from '../../../executors/ha-ui.js';

// Shared plumbing for every Home Assistant driver module, plus the verbs for
// getting into a Home Assistant at all. The helpers live in a module that also
// exports verbs on purpose: Attest bundles only discovered driver modules into
// the session VM, so a helper-only file (e.g. under `_lib/`) is never shipped
// and its importers fail to load there.
//
// Two executors, one browser:
//   web    built-in: goto, URL waits, selector waits, screenshots as evidence
//   ha-ui  this project's: trusted clicks/typing on shadow-DOM controls (see
//          executors/ha-ui.ts for why the built-in click/fill cannot reach them)
// Framework imports stay type-only: drivers are bundled into the session VM,
// where @sageox/attest is not installed.

// Where HA lands a signed-in person: the Overview dashboard, at /home on
// current releases and /lovelace/... on older ones replayed for regressions.
export const DASHBOARD_PATH = '/(home|lovelace)(/.*)?$';

/** Which disposable instance a scenario runs against (see ha/compose.yaml). */
export type Slot = 'fresh' | 'onboarding' | 'ready' | 'supervised';

/** Pin this scenario to one fixture slot; later verbs read it back. */
export async function useSlot(ctx: VerbContext, slot: Slot): Promise<string> {
  const raw = await ui(ctx, { executor: 'ha-ui', kind: 'origin', payload: { slot } }, `Resolve the ${slot} instance`);
  const origin = String(raw.origin);
  ctx.state.set('haOrigin', origin);
  ctx.state.set('haSlot', slot);
  return origin;
}

/**
 * The address that reaches `port` inside this scenario's Home Assistant
 * container, from where the browser is: 8123 is the instance's own address;
 * 8196 is the port the fixture forwards (scripts/ha.sh `HA_PORT_ALT`, which
 * differs per project); any other port is the same host at that port, where
 * nothing is forwarded, so nothing answers. For changing HA's web server port.
 */
export async function originAtPort(ctx: VerbContext, port: number | string): Promise<string> {
  const slot = ctx.state.get('haSlot');
  if (typeof slot !== 'string') throw new Error('No Home Assistant chosen yet: a Given step must pick the fixture first');
  const raw = await ui(ctx, { executor: 'ha-ui', kind: 'origin', payload: { slot, port } }, `Find the address of port ${port}`);
  return String(raw.origin);
}

export function origin(ctx: VerbContext): string {
  const value = ctx.state.get('haOrigin');
  if (typeof value !== 'string') throw new Error('No Home Assistant chosen yet: a Given step must pick the fixture first');
  return value;
}

export function target(css: string, options: { text?: string; textIncludes?: string; within?: string } = {}): HaTarget {
  return { css, text: options.text ?? null, textIncludes: options.textIncludes ?? null, within: options.within ?? null };
}

async function ui(ctx: VerbContext, action: HaUiAction, what: string): Promise<JsonObject> {
  const outcome = await ctx.dispatch(action);
  if (outcome.status !== 'completed') {
    const reason = outcome.diagnostics?.[0]?.message ?? outcome.status;
    // ha-ui takes no screenshots itself; capture the screen it gave up on.
    await capture(ctx, `Screen when "${what}" failed`).catch(() => undefined);
    throw new Error(`${what}: ${reason}`);
  }
  return outcome.raw as JsonObject;
}

/**
 * Screenshot the current screen as step evidence. The built-in web executor
 * captures one after each of its actions; waiting for <body> is the cheapest
 * action that is always immediately satisfied.
 */
export async function capture(ctx: VerbContext, label: string): Promise<void> {
  const action: WebAction = {
    executor: 'web',
    kind: 'waitFor',
    payload: { selector: 'body', textContains: null, hydrated: null, gone: null, timeoutMs: 5_000, label },
  };
  await ctx.dispatch(action);
}

export function press(ctx: VerbContext, control: HaTarget, label: string, timeoutMs: number | null = null) {
  return ui(ctx, { executor: 'ha-ui', kind: 'press', payload: { target: control, timeoutMs, label } }, label);
}

/**
 * Press a named key, `times` in a row: Enter to submit a search, arrows to step
 * through a chart or menu, Escape to close. With `control` the key goes to that
 * control (focused first, as tabbing to it would, without selecting its text);
 * with null it goes wherever focus already is, e.g. the field just typed into.
 * `modifiers` are held meanwhile: `['Shift']` with Tab goes back a field.
 */
export async function key(
  ctx: VerbContext,
  name: HaKey,
  label: string,
  control: HaTarget | null = null,
  times = 1,
  timeoutMs: number | null = null,
  modifiers: HaModifier[] = [],
): Promise<void> {
  await ui(ctx, { executor: 'ha-ui', kind: 'key', payload: { target: control, key: name, times, timeoutMs, modifiers, label } }, label);
  await capture(ctx, label);
}

/** Replace a field's value with trusted typing. Register secrets BEFORE calling. */
export function type(ctx: VerbContext, control: HaTarget, text: string, label: string) {
  return ui(ctx, { executor: 'ha-ui', kind: 'type', payload: { target: control, text, timeoutMs: null, label } }, label);
}

/** The credentials ha-ui can type from session env (scripts/ha.sh writes them). */
export type CredentialEnv =
  | 'HA_OWNER_USERNAME'
  | 'HA_OWNER_PASSWORD'
  | 'HA_MEMBER_USERNAME'
  | 'HA_MEMBER_PASSWORD'
  | 'HA_SUPERVISED_USERNAME'
  | 'HA_SUPERVISED_PASSWORD';

/** Type a credential the executor reads from session env; the value never reaches this driver. */
export function typeFromEnv(ctx: VerbContext, control: HaTarget, fromEnv: CredentialEnv, label: string) {
  return ui(ctx, { executor: 'ha-ui', kind: 'type', payload: { target: control, fromEnv, timeoutMs: null, label } }, label);
}

export function paste(ctx: VerbContext, control: HaTarget, text: string, label: string) {
  return ui(ctx, { executor: 'ha-ui', kind: 'paste', payload: { target: control, text, timeoutMs: null, label } }, label);
}

// --- Pointer, wheel, screen size and files --------------------------------
//
// Each is a real gesture through the browser (see executors/ha-ui.ts), never
// a scripted event, and screenshots the screen it leaves as the step's
// evidence. A disabled control refuses a drag or a slide; anything covered
// refuses all of them.

/**
 * Point the mouse at a control and leave it there, so whatever responds only
 * to hover (a card's edit menu, a chart tooltip) shows. A disabled control
 * may be pointed at; a covered one may not.
 */
export async function hover(ctx: VerbContext, control: HaTarget, label: string, timeoutMs: number | null = null): Promise<void> {
  await ui(ctx, { executor: 'ha-ui', kind: 'hover', payload: { target: control, timeoutMs, label } }, label);
  await capture(ctx, label);
}

/**
 * Press on `control`, drag, and let go over `destination`: another control,
 * or an offset in CSS px (`{ dx, dy }`) from where it was grabbed. `at` picks
 * where in the destination to let go, as fractions of its box (default the
 * center); a sortable list decides before or after by which half it lands
 * in. Both ends must be on screen together. `nativeDrag` says the page
 * started an HTML drag-and-drop (sortable lists) rather than tracking the
 * pointer (sliders, canvases); either way the drop is the page's to judge.
 */
export async function drag(
  ctx: VerbContext,
  control: HaTarget,
  destination: HaTarget | { dx: number; dy: number },
  label: string,
  options: { at?: HaFraction; timeoutMs?: number } = {},
): Promise<{ nativeDrag: boolean }> {
  const toTarget = 'css' in destination;
  const raw = await ui(
    ctx,
    {
      executor: 'ha-ui',
      kind: 'drag',
      payload: {
        target: control,
        to: toTarget ? destination : null,
        by: toTarget ? null : destination,
        at: options.at ?? null,
        timeoutMs: options.timeoutMs ?? null,
        label,
      },
    },
    label,
  );
  await capture(ctx, label);
  return { nativeDrag: raw.nativeDrag === true };
}

/**
 * Drag a slider's thumb to `value`, in the slider's own units (what it
 * announces as its value; HA's brightness, position and volume sliders count
 * in percent). `control` is the slider or a component that draws one.
 * Returns the value the slider shows once it settles; assert on it, since a
 * pixel lands on the nearest step.
 */
export async function setSlider(
  ctx: VerbContext,
  control: HaTarget,
  value: number,
  label: string,
  timeoutMs: number | null = null,
): Promise<{ value: number | null; min: number; max: number }> {
  const raw = await ui(ctx, { executor: 'ha-ui', kind: 'slide', payload: { target: control, value, timeoutMs, label } }, label);
  await capture(ctx, label);
  return { value: typeof raw.value === 'number' ? raw.value : null, min: Number(raw.min), max: Number(raw.max) };
}

/**
 * Turn the mouse wheel over a control, in notches of 100 CSS px; negative
 * `deltaY` turns it up (zooms in on HA's charts, scrolls up elsewhere).
 * `modifiers` are keys held meanwhile: HA's history and energy charts zoom
 * only with Control held and scroll the page otherwise.
 */
export async function wheel(
  ctx: VerbContext,
  control: HaTarget,
  turn: { deltaY: number; deltaX?: number; modifiers?: HaModifier[] },
  label: string,
  timeoutMs: number | null = null,
): Promise<void> {
  const payload = { target: control, deltaX: turn.deltaX ?? 0, deltaY: turn.deltaY, modifiers: turn.modifiers ?? [], timeoutMs, label };
  await ui(ctx, { executor: 'ha-ui', kind: 'wheel', payload }, label);
  await capture(ctx, label);
}

/** A phone held upright, in CSS px: HA lays out narrow below 870 px wide. */
export const PHONE_SCREEN = { width: 390, height: 844 } as const;

/**
 * Show the page at `size` (CSS px), or with `null` at the size the session
 * opened with. A desktop browser resized, not a phone: layout and media
 * queries follow the width; touch is not emulated. It lasts until changed or
 * the scenario ends (each scenario gets a fresh browser), but a scenario that
 * shrinks it should put it back before steps that assume a desktop.
 */
export async function setViewport(ctx: VerbContext, size: { width: number; height: number } | null, label: string): Promise<{ width: number; height: number }> {
  const raw = await ui(ctx, { executor: 'ha-ui', kind: 'viewport', payload: { size: size ? { width: size.width, height: size.height } : null, timeoutMs: null, label } }, label);
  await capture(ctx, label);
  return { width: Number(raw.width), height: Number(raw.height) };
}

/**
 * Press an upload control and answer the file chooser it opens with `fixture`,
 * a file name under tests/bdd/acceptance/fixtures/ (shipped into every
 * session; never from the internet). Fails if the press opens no chooser, so
 * a disabled upload button refuses as it would for a person. What happens to
 * the file next (an upload, a preview) is the page's: wait for it.
 */
export async function attachFile(ctx: VerbContext, control: HaTarget, fixture: string, label: string, timeoutMs: number | null = null): Promise<void> {
  await ui(ctx, { executor: 'ha-ui', kind: 'attach', payload: { target: control, file: fixture, timeoutMs, label } }, label);
  await capture(ctx, label);
}

/**
 * Press an upload control and answer its file chooser with the newest file
 * this scenario's browser downloaded (a backup, a log), uploaded under the
 * name `as` (a person's browser would have saved it under a real name, and
 * some uploads check it: HA's backup upload wants `*.tar`). Waits up to 30 s
 * for the download to finish. Fails as `ha-ui.no-download` if the scenario
 * downloaded nothing, and like `attachFile` if no chooser opens. Returns the
 * size uploaded, in bytes.
 */
export async function attachDownload(ctx: VerbContext, control: HaTarget, as: string, label: string, timeoutMs: number | null = null): Promise<{ bytes: number | null }> {
  const raw = await ui(ctx, { executor: 'ha-ui', kind: 'attach', payload: { target: control, download: { as }, timeoutMs, label } }, label);
  await capture(ctx, label);
  return { bytes: typeof raw.bytes === 'number' ? raw.bytes : null };
}

/**
 * Read page state through every shadow root. `project` is page-side source,
 * `(ha) => ({...})`, where `ha` offers deepAll(css), visible(el), disabled(el)
 * and text(el). Return plain JSON only. If the page shows Home Assistant's
 * "Unable to connect" screen, ha-ui presses its Retry now first (see
 * executors/ha-ui.ts MAX_RECONNECTS) and records an `ha-ui.reconnected` warning.
 */
export async function read<T extends JsonObject>(ctx: VerbContext, project: string, label: string): Promise<T> {
  const raw = await ui(ctx, { executor: 'ha-ui', kind: 'read', payload: { project, timeoutMs: null, label } }, label);
  return raw.data as T;
}

/**
 * Poll a read projection (same shape as `read`) until it returns `done: true`.
 * `sticky` names boolean fields OR-ed across every poll, so `ever.<field>`
 * says whether that was EVER true while the executor watched. A timeout is
 * data (`satisfied: false`); the caller decides what it means. It only
 * watches: it never presses Retry now on "Unable to connect", because the
 * restart verb watches a deliberate disconnect through it.
 */
export async function until<T extends JsonObject>(
  ctx: VerbContext,
  project: string,
  label: string,
  timeoutMs: number,
  sticky: readonly string[] = [],
): Promise<{ satisfied: boolean; data: T | null; ever: Record<string, boolean> }> {
  const raw = await ui(ctx, { executor: 'ha-ui', kind: 'until', payload: { project, sticky: [...sticky], timeoutMs, label } }, label);
  return { satisfied: raw.satisfied === true, data: (raw.data ?? null) as T | null, ever: (raw.ever ?? {}) as Record<string, boolean> };
}

/** A real browser reload of the current page; true once a new document finished loading. */
export async function reloadPage(ctx: VerbContext, label: string, timeoutMs = 30_000): Promise<boolean> {
  const raw = await ui(ctx, { executor: 'ha-ui', kind: 'reload', payload: { timeoutMs, label } }, label);
  await settleConnection(ctx, label);
  return raw.reloaded === true;
}

// Done once HA's frontend has connected, or the page is not HA's app shell at
// all (sign-in and onboarding pages make no websocket connection).
const CONNECTED_OR_NOT_THE_APP = `() => {
  const root = document.querySelector('home-assistant');
  return { done: !root || !!(root.hass && root.hass.connected) };
}`;
// Connecting takes well under a second on a healthy page, so this budget is
// only spent when the frontend is stuck; nothing on screen can draw before it
// connects, so the wait after a navigation would spend that time anyway.
const CONNECT_BUDGET_MS = 10_000;

/**
 * After a page load, give HA's frontend its first websocket connection. When
 * that fails, HA shows "Unable to connect ... Retry now": ha-ui presses Retry
 * now (bounded) and records each press as an `ha-ui.reconnected` warning in
 * the run report. Never fails the step: a page that stays unreachable fails
 * the wait after it, under its own name.
 */
async function settleConnection(ctx: VerbContext, label: string): Promise<void> {
  const watch = `${label}: wait for Home Assistant to connect`;
  await ui(ctx, { executor: 'ha-ui', kind: 'until', payload: { project: CONNECTED_OR_NOT_THE_APP, sticky: [], timeoutMs: CONNECT_BUDGET_MS, label: watch, reconnect: true } }, watch);
}

/**
 * Read what Home Assistant itself reports over REST, polling until `project`
 * (source evaluated over the parsed JSON body) returns `done: true`. Read-only:
 * the executor allows GET on /api/states and /api/config of `ready` only.
 */
export async function observe<T extends JsonObject>(
  ctx: VerbContext,
  path: '/api/states' | '/api/config',
  project: string,
  label: string,
  timeoutMs = 10_000,
): Promise<{ reachable: boolean; satisfied: boolean; data: T | null }> {
  const slot = ctx.state.get('haSlot');
  const raw = await ui(ctx, { executor: 'ha-ui', kind: 'observe', payload: { slot: typeof slot === 'string' ? slot : null, path, project, timeoutMs, label } }, label);
  return { reachable: raw.reachable === true, satisfied: raw.satisfied === true, data: (raw.data ?? null) as T | null };
}

// The page's own script can cancel a navigation in flight: HA closes a dialog
// with history.back(), and on a loaded host that lands after the next goto
// has started. The browser then keeps the old page and the goto still
// reports done. One more try is what a person does; a page that cancels it
// again is a real fault and fails here, by name.
const GOTO_ATTEMPTS = 2;

/** The current document's identity: a new document always has a new timeOrigin. */
async function documentOrigin(ctx: VerbContext, label: string): Promise<number | null> {
  // Watches only: no Retry now press while checking which page this is.
  const raw = await ui(ctx, { executor: 'ha-ui', kind: 'read', payload: { project: '() => ({ origin: performance.timeOrigin })', timeoutMs: null, label, reconnect: false } }, label);
  const value = (raw.data as { origin?: unknown } | null)?.origin;
  return typeof value === 'number' ? value : null;
}

/** Navigate within the chosen instance (a full page load, as typing the address does). */
export async function goto(ctx: VerbContext, path: string, label: string): Promise<string> {
  const action: WebAction = {
    executor: 'web',
    kind: 'goto',
    payload: { path: new URL(path, origin(ctx)).href, timeoutMs: null, label },
  };
  for (let attempt = 1; ; attempt += 1) {
    const before = await documentOrigin(ctx, `${label}: note the page before`);
    const outcome = await ctx.dispatch(attempt === 1 ? action : { ...action, payload: { ...action.payload, label: `${label} (again: the page cancelled the first try)` } });
    if (outcome.status !== 'completed') throw new Error(`${label}: navigation ${outcome.status}`);
    const after = await documentOrigin(ctx, `${label}: did a new page load?`);
    if (before === null || after !== before) {
      await settleConnection(ctx, label);
      return (outcome.raw as { url: string }).url;
    }
    if (attempt >= GOTO_ATTEMPTS) throw new Error(`${label}: the page cancelled the navigation ${GOTO_ATTEMPTS} times; the old page is still showing`);
  }
}

/**
 * Wait for a control or screen to be visible (through shadow roots), then
 * screenshot it as the step's visual evidence. Pass a target, not a bare
 * selector: the built-in waitFor's visibility test does not see into HA's
 * component hosts reliably. On HA's "Unable to connect" screen, ha-ui presses
 * Retry now and keeps waiting within the same timeout; if HA is still
 * unreachable at the end it fails as `ha-ui.connection-lost`, not "missing".
 */
export async function waitFor(ctx: VerbContext, control: HaTarget, label: string, timeoutMs: number | null = null) {
  await ui(ctx, { executor: 'ha-ui', kind: 'wait', payload: { target: control, timeoutMs, label } }, label);
  await capture(ctx, label);
}

// The built-in URL wait still needs a moment to sample the address and take
// its screenshot when the watch before it used the whole budget.
const URL_VERDICT_MIN_MS = 1_000;

/**
 * Wait until the live URL matches. Returns false only for a clean "never
 * matched" so a verb can branch on it; any other failure throws.
 */
export async function waitForPath(ctx: VerbContext, pathPattern: string, label: string, timeoutMs: number): Promise<boolean> {
  const escaped = origin(ctx).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const source = `^${escaped}${pathPattern}`;
  const started = Date.now();
  // Watched through ha-ui first: a page stuck on HA's "Unable to connect"
  // screen never changes address, and ha-ui presses its Retry now within this
  // same budget. The built-in wait then gives the verdict and the screenshot,
  // at once when the address already matches.
  await ui(ctx, {
    executor: 'ha-ui',
    kind: 'until',
    payload: { project: `() => ({ done: new RegExp(${JSON.stringify(source)}).test(location.href) })`, sticky: [], timeoutMs, label, reconnect: true },
  }, label);
  const action: WebAction = {
    executor: 'web',
    kind: 'waitForURL',
    payload: { url: null, pattern: { source, flags: '' }, timeoutMs: Math.max(URL_VERDICT_MIN_MS, timeoutMs - (Date.now() - started)), label },
  };
  const outcome = await ctx.dispatch(action);
  if (outcome.status === 'completed') return true;
  if (outcome.diagnostics?.some((diagnostic) => diagnostic.code === 'attest.web.url-unmatched')) return false;
  throw new Error(`${label}: URL wait ${outcome.status}`);
}

// --- Screens people name: "Settings", "Automations", ... ---------------------
//
// One row per screen a step may name. `path` is where HA's own links go on
// current releases; `landmark` is the component HA renders for that screen
// (frontend src/panels/**, router `tag:`), so "opened" means HA drew the
// screen, not merely that the URL changed. Screens under Settings are for
// administrators only; the dashboards at the end are for everyone. To add one:
// a row here, plus a copy of business-actions/common-open-automations.md with
// the name swapped.
export const SCREENS: Readonly<Record<string, { path: string; landmark: string }>> = {
  Settings: { path: '/config/dashboard', landmark: 'ha-config-dashboard' },
  Automations: { path: '/config/automation/dashboard', landmark: 'ha-automation-picker' },
  Dashboards: { path: '/config/lovelace/dashboards', landmark: 'ha-config-lovelace-dashboards' },
  Integrations: { path: '/config/integrations/dashboard', landmark: 'ha-config-integrations-dashboard' },
  Devices: { path: '/config/devices/dashboard', landmark: 'ha-config-devices-dashboard' },
  Entities: { path: '/config/entities', landmark: 'ha-config-entities' },
  Helpers: { path: '/config/helpers', landmark: 'ha-config-helpers' },
  Areas: { path: '/config/areas/dashboard', landmark: 'ha-config-areas-dashboard' },
  People: { path: '/config/person', landmark: 'ha-config-person' },
  Users: { path: '/config/users', landmark: 'ha-config-users' },
  Backups: { path: '/config/backup/overview', landmark: 'ha-config-backup-overview' },
  System: { path: '/config/system', landmark: 'ha-config-system-navigation' },
  Scripts: { path: '/config/script/dashboard', landmark: 'ha-script-picker' },
  Scenes: { path: '/config/scene/dashboard', landmark: 'ha-scene-dashboard' },
  // Settings > Tools (Developer tools before 2026); its router opens the last
  // tab used, YAML on a fresh session.
  Tools: { path: '/config/tools', landmark: 'ha-panel-tools' },
  // The Overview's Lights summary dashboard.
  Lights: { path: '/light', landmark: 'ha-panel-light' },
};

function screenNamed(name: string | undefined): { name: string; path: string; landmark: string } {
  const screen = name ? SCREENS[name] : undefined;
  if (!name || !screen) throw new Error(`Unknown screen "${String(name)}"; known: ${Object.keys(SCREENS).join(', ')} (add a row to SCREENS in drivers/web/home.ts)`);
  return { name, ...screen };
}

/**
 * Where the browser is, as Home Assistant's own frontend sees it. Page-side
 * source for `until`. `screenShown` is the named screen drawn at its path;
 * `onDashboard` is a dashboard panel (Overview or a user dashboard) drawn at
 * its own path, which is where HA puts someone it refuses. `doneWhen` picks
 * what ends the wait: the user record loaded, the screen drawn, or HA having
 * settled either way (the screen, a dashboard, or its No access screen).
 */
function whereProjection(screen: { path: string; landmark: string } | null, doneWhen: 'user' | 'screen' | 'settled'): string {
  return `(ha) => {
    const root = document.querySelector('home-assistant');
    const hass = root ? root.hass : undefined;
    const path = location.pathname;
    const panel = hass && hass.panels ? hass.panels[path.split('/')[1] || ''] : undefined;
    const shown = (css) => ha.deepAll(css).some(ha.visible);
    const screen = ${JSON.stringify(screen)};
    const screenShown = !!screen && path.startsWith(screen.path) && shown(screen.landmark);
    const onDashboard = !!panel && ['home', 'lovelace'].includes(panel.component_name) && shown('ha-panel-home, ha-panel-lovelace');
    const noAccess = shown('ha-panel-notfound');
    return {
      done: ${{ user: '!!(hass && hass.user)', screen: 'screenShown', settled: 'screenShown || onDashboard || noAccess' }[doneWhen]},
      path,
      screenShown,
      adminPage: shown('ha-panel-config'),
      onDashboard,
      noAccess,
      connected: !!(hass && hass.connected),
      running: !!(hass && hass.config && hass.config.state === 'RUNNING'),
      isAdmin: hass && hass.user ? hass.user.is_admin === true : null,
    };
  }`;
}

interface Where extends JsonObject {
  done: boolean;
  path: string;
  screenShown: boolean;
  adminPage: boolean;
  onDashboard: boolean;
  noAccess: boolean;
  connected: boolean;
  running: boolean;
  isAdmin: boolean | null;
}

/** What `attemptToOpen` leaves in session state for `keptOut` to judge. */
interface OpenAttempt extends JsonObject {
  screen: string;
  outcome: 'opened' | 'refused' | 'nothing';
  contentEverShown: boolean;
}

/**
 * Open an address the way a bookmark or a typed URL would and watch until HA
 * settles: it drew the page, or refused (sent the person to a dashboard, or
 * showed its No access screen). Records the attempt as `haOpenAttempt` so
 * "{persona} should be kept out of {screen} ..." can judge it, including
 * whether any Settings content (`ha-panel-config`) EVER drew while watching.
 *
 * `screen` names the SCREENS row the attempt belongs to. A verb opening one
 * item (an automation, a scene) passes that item's `path` and the component
 * that draws it as `landmark`; both default to the screen's own row.
 */
export async function attemptToOpen(
  ctx: VerbContext,
  screenName: string,
  item: { path: string; landmark: string; label: string } | null = null,
): Promise<{ screen: string; outcome: OpenAttempt['outcome']; isAdmin: boolean | null; adminWasRefused: boolean }> {
  const screen = screenNamed(screenName);
  const target = item ?? { path: screen.path, landmark: screen.landmark, label: screen.name };
  await goto(ctx, target.path, `Open ${target.label}`);
  const watch = await until<Where>(ctx, whereProjection(target, 'settled'), `Wait for ${target.label}, or for Home Assistant to refuse it`, 20_000, ['screenShown', 'adminPage']);
  const where = watch.data;
  const outcome: OpenAttempt['outcome'] = where?.screenShown ? 'opened' : where?.onDashboard || where?.noAccess ? 'refused' : 'nothing';
  const attempt: OpenAttempt = { screen: screen.name, outcome, contentEverShown: watch.ever.screenShown === true || watch.ever.adminPage === true };
  ctx.state.set('haOpenAttempt', attempt);
  await capture(ctx, outcome === 'opened' ? target.label : `After asking for ${target.label}`);
  return { screen: screen.name, outcome, isAdmin: where?.isAdmin ?? null, adminWasRefused: outcome === 'refused' && where?.isAdmin === true };
}

// The frontend is usable again: connected, HA running, signed-in user known,
// and the app shell drawn. Used after a reload and after a restart.
const USABLE = `(ha) => {
  const root = document.querySelector('home-assistant');
  const hass = root ? root.hass : undefined;
  const connected = !!(hass && hass.connected);
  const running = !!(hass && hass.config && hass.config.state === 'RUNNING');
  const shell = ha.deepAll('home-assistant-main').some(ha.visible);
  return { done: connected && running && !!(hass && hass.user) && shell, connected, running, shell, path: location.pathname };
}`;

// --- Device states as Home Assistant reports them ---------------------------
//
// "{state}" in "the \"X\" should be {state} in Home Assistant", as people say
// it. Each form becomes a check over the entity's REST state object. Add a
// form here rather than a second phrase: the phrase claims every
// `should be ... in Home Assistant` step in the corpus.

// CSS named-color hues, which is what HA's `color_name` resolves to.
const COLOR_HUES: Readonly<Record<string, number>> = {
  red: 0, orange: 39, yellow: 60, green: 120, cyan: 180, blue: 240, purple: 300, magenta: 300, pink: 350,
};
// Degrees of hue either way that still read as the named color. HA stores
// hs_color with float rounding, and a demo light's own defaults are not exact.
const HUE_TOLERANCE = 15;
// HA brightness is 0-255; "20%" means round(b / 255 * 100), which loses up to
// one percentage point either way when the UI wrote it from a slider.
const PERCENT_TOLERANCE = 1;
// hs_color saturation is 0-100. Below 15 a person sees white; a named color
// such as "blue" needs at least 50, or it reads as a pale tint of white.
const WHITE_SATURATION_MAX = 15;
const COLOR_SATURATION_MIN = 50;

type Expectation =
  | { kind: 'state'; state: string }
  | { kind: 'number'; value: number }
  | { kind: 'brightness'; percent: number; color: string | null }
  | { kind: 'temperature'; value: number };

function expectationFor(phrase: string | undefined): Expectation {
  const text = (phrase ?? '').trim().toLowerCase();
  if (!text) throw new Error('The step names no state to check');
  let match = /^at (\d{1,3})% brightness$/.exec(text);
  if (match) return { kind: 'brightness', percent: Number(match[1]), color: null };
  match = /^(\w+) at (\d{1,3}) percent$/.exec(text);
  if (match) {
    if (!(match[1] in COLOR_HUES) && match[1] !== 'white') throw new Error(`Unknown color "${match[1]}"; known: white, ${Object.keys(COLOR_HUES).join(', ')}`);
    return { kind: 'brightness', percent: Number(match[2]), color: match[1] };
  }
  match = /^set to (-?\d+(?:\.\d+)?) degrees$/.exec(text);
  if (match) return { kind: 'temperature', value: Number(match[1]) };
  if (/^-?\d+(?:\.\d+)?$/.test(text)) return { kind: 'number', value: Number(text) };
  if (/^[a-z][a-z ]*$/.test(text)) return { kind: 'state', state: text.replace(/ /g, '_') };
  throw new Error(`Unsupported state "${phrase}": add a form to expectationFor in drivers/web/home.ts`);
}

/** REST-side source: find the one entity with this friendly name and judge it. */
function deviceProjection(name: string, expectation: Expectation): string {
  return `(states) => {
    const name = ${JSON.stringify(name)};
    const want = ${JSON.stringify(expectation)};
    const hues = ${JSON.stringify(COLOR_HUES)};
    let found = states.filter((s) => s.attributes && s.attributes.friendly_name === name);
    if (found.length === 0) found = states.filter((s) => s.attributes && String(s.attributes.friendly_name).toLowerCase() === name.toLowerCase());
    if (found.length !== 1) return { done: false, count: found.length, entity: null, state: null, detail: null };
    const entity = found[0];
    const a = entity.attributes;
    const percent = typeof a.brightness === 'number' ? Math.round((a.brightness / 255) * 100) : null;
    let matches = false;
    let detail = entity.state;
    if (want.kind === 'state') matches = entity.state === want.state;
    if (want.kind === 'number') matches = Number(entity.state) === want.value;
    if (want.kind === 'temperature') {
      detail = 'target ' + a.temperature;
      matches = Number(a.temperature) === want.value;
    }
    if (want.kind === 'brightness') {
      detail = entity.state + ' at ' + percent + '%';
      matches = entity.state === 'on' && percent !== null && Math.abs(percent - want.percent) <= ${PERCENT_TOLERANCE};
      if (want.color !== null) {
        const hs = Array.isArray(a.hs_color) ? a.hs_color : null;
        detail += hs ? ', hue ' + Math.round(hs[0]) + ' saturation ' + Math.round(hs[1]) : ', no color';
        if (want.color === 'white') matches = matches && (!hs || hs[1] < ${WHITE_SATURATION_MAX});
        else {
          const gap = hs ? Math.abs(((hs[0] - hues[want.color]) % 360 + 540) % 360 - 180) : 360;
          matches = matches && !!hs && hs[1] >= ${COLOR_SATURATION_MIN} && gap <= ${HUE_TOLERANCE};
        }
      }
    }
    return { done: matches, count: 1, entity: entity.entity_id, state: entity.state, detail };
  }`;
}

// --- Verbs: pick the fixture slot, open it, sign in. ---

const SLOTS: readonly Slot[] = ['fresh', 'onboarding', 'ready', 'supervised'];

// Who signs in: the onboarded owner (Jordan) or the household member without
// admin rights (Casey). Both are generated per run by scripts/ha.sh.
const ACCOUNTS = {
  owner: { username: 'HA_OWNER_USERNAME', password: 'HA_OWNER_PASSWORD' },
  member: { username: 'HA_MEMBER_USERNAME', password: 'HA_MEMBER_PASSWORD' },
} as const satisfies Record<string, { username: CredentialEnv; password: CredentialEnv }>;
const SUPERVISED_OWNER = { username: 'HA_SUPERVISED_USERNAME', password: 'HA_SUPERVISED_PASSWORD' } as const satisfies { username: CredentialEnv; password: CredentialEnv };

export const verbs = {
  async use(ctx: VerbContext, body?: { slot?: string }): Promise<{ slot: string }> {
    const slot = body?.slot as Slot;
    if (!SLOTS.includes(slot)) throw new Error(`Unknown fixture slot "${String(body?.slot)}"; expected one of ${SLOTS.join(', ')}`);
    await useSlot(ctx, slot);
    return { slot };
  },

  async open(ctx: VerbContext): Promise<{ opened: boolean; path: string }> {
    const url = await goto(ctx, '/', 'Open Home Assistant');
    return { opened: true, path: new URL(url).pathname };
  },

  // Credentials are generated per run by scripts/ha.sh and forwarded as
  // session env by attest.server.ts. The ha-ui executor types them straight
  // from env, so they never pass through this verb.
  async signIn(ctx: VerbContext, body?: { as?: string }): Promise<{ signedIn: boolean; isAdmin: boolean | null }> {
    const as = body?.as ?? 'owner';
    if (as !== 'owner' && as !== 'member') throw new Error(`Unknown account "${as}"; expected owner or member`);
    // The Home Assistant OS VM has its own owner (Jordan), from scripts/haos.sh.
    const account = as === 'owner' && ctx.state.get('haSlot') === 'supervised' ? SUPERVISED_OWNER : ACCOUNTS[as];
    await goto(ctx, '/', 'Open the sign-in page');
    await waitFor(ctx, target('input[name="username"]'), 'Wait for the sign-in form');
    await typeFromEnv(ctx, target('input[name="username"]'), account.username, 'Enter the username');
    await typeFromEnv(ctx, target('input[name="password"]'), account.password, 'Enter the password');
    await press(ctx, target('ha-button', { text: 'Log in' }), 'Press Log in');
    const signedIn = await waitForPath(ctx, DASHBOARD_PATH, 'Wait for the dashboard', 20_000);
    // Who HA says is signed in, from the frontend's own user record.
    const who = await until<Where>(ctx, whereProjection(null, 'user'), 'Read who is signed in', 10_000);
    return { signedIn, isAdmin: who.data?.isAdmin ?? null };
  },

  // A real browser reload of whatever page is showing, then a wait for the
  // frontend to reconnect and redraw. `samePath` says whether HA kept the
  // address; the screen itself is judged by a later step.
  async reload(ctx: VerbContext): Promise<{ reloaded: boolean; usable: boolean; samePath: boolean }> {
    const before = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Note the current page');
    const reloaded = await reloadPage(ctx, 'Reload the page');
    const back = await until<{ path: string }>(ctx, USABLE, 'Wait for Home Assistant to draw the page again', 20_000);
    await capture(ctx, 'The page after the reload');
    return { reloaded, usable: back.satisfied, samePath: back.data?.path === before.path };
  },

  // Restart the way a person does: Settings > System, the power icon,
  // "Restart Home Assistant", then confirm. Proof it happened is the frontend
  // losing its connection (the "Connection lost" toast) and then reconnecting
  // to a running HA; both are what the person sees. Needs an administrator.
  async restart(ctx: VerbContext): Promise<{ wentAway: boolean; toldConnectionLost: boolean; cameBack: boolean }> {
    await goto(ctx, '/config/system', 'Open Settings > System');
    // The labeled <button> itself; its icon is slotted inside it, and a click
    // landing on the icon counts as a click on the button.
    const power = target('button[aria-label="Restart Home Assistant"]', { within: 'ha-config-system-navigation' });
    await waitFor(ctx, power, 'Wait for the restart control');
    await press(ctx, power, 'Press the restart (power) icon');
    const choice = target('ha-list-item-button', { text: 'Restart Home Assistant', within: 'dialog-restart' });
    await waitFor(ctx, choice, 'Wait for the restart options');
    await press(ctx, choice, 'Choose Restart Home Assistant');
    const confirm = target('ha-button[slot="primaryAction"]', { text: 'Restart', within: 'dialog-box' });
    await waitFor(ctx, confirm, 'Wait for the restart confirmation');
    await press(ctx, confirm, 'Confirm the restart');
    // Shutdown starts within milliseconds of the call; 30 s covers a host
    // loaded with other containers without hiding a restart that never began.
    const gone = await until(ctx, `() => {
      const root = document.querySelector('home-assistant');
      return { done: !!(root && root.hass && root.hass.connected === false) };
    }`, 'Wait for Home Assistant to go away', 30_000);
    // Evidence only, never a gate: the frontend shows its "Connection lost"
    // toast 1 s after disconnecting, and a fast enough restart could beat it.
    const toast = await until(ctx, `(ha) => ({
      done: ha.deepAll('ha-toast').some((t) => ha.deepAll('span.message', t).some((m) => ha.visible(m) && ha.text(m).startsWith('Connection lost'))),
    })`, 'Wait for the "Connection lost" notice', 10_000);
    await capture(ctx, 'Home Assistant restarting');
    // A demo boot is ~5 s idle; 180 s matches the first-boot budget in
    // scripts/ha-fixture.mjs for a host running many instances at once.
    const back = await until(ctx, USABLE, 'Wait for Home Assistant to come back', 180_000);
    await capture(ctx, 'Home Assistant is back');
    return { wentAway: gone.satisfied, toldConnectionLost: toast.satisfied, cameBack: back.satisfied };
  },

  // Open a named screen (see attemptToOpen). `adminWasRefused` is the
  // failure for an administrator; for someone without admin rights a refusal
  // is HA's normal answer, judged by a Then.
  async openScreen(ctx: VerbContext, body?: { screen?: string }) {
    return attemptToOpen(ctx, String(body?.screen));
  },

  // Open a card on the Overview by the name it shows, the way a person
  // clicks it: a summary card leads to its dashboard, a device's card opens
  // its details. Proof it responded: the browser left the Overview, or a
  // details dialog drew.
  async openOverviewCard(ctx: VerbContext, body?: { card?: string }): Promise<{ card: string; responded: boolean; path: string | null }> {
    const name = body?.card;
    if (!name) throw new Error('openOverviewCard needs the name the card shows');
    await goto(ctx, '/home', 'Open the Overview');
    const card = target('ha-card', { text: name, within: 'ha-panel-home' });
    await waitFor(ctx, card, `Wait for the "${name}" card`, 20_000);
    await press(ctx, card, `Open the "${name}" card`);
    const after = await until<{ path: string }>(ctx, `(ha) => {
      const details = ha.deepAll('ha-more-info-dialog').some((dialog) => ha.deepAll('*', dialog).some(ha.visible));
      return { done: !location.pathname.startsWith('/home') || details, path: location.pathname };
    }`, `Wait for the "${name}" card to respond`, 10_000);
    await capture(ctx, `After opening the "${name}" card`);
    return { card: name, responded: after.satisfied, path: after.data?.path ?? null };
  },

  // Is the named screen showing right now? Reads in place: never navigates,
  // so it can follow a reload or a restart without masking either.
  async onScreen(ctx: VerbContext, body?: { screen?: string }): Promise<{ screen: string; shown: boolean; path: string | null }> {
    const screen = screenNamed(body?.screen);
    const watch = await until<Where>(ctx, whereProjection(screen, 'screen'), `Look for ${screen.name}`, 10_000);
    await capture(ctx, screen.name);
    return { screen: screen.name, shown: watch.data?.screenShown === true, path: watch.data?.path ?? null };
  },

  // What someone refused a Settings screen experiences on 2026.11: no
  // message; the frontend sends them to their default dashboard
  // (partial-panel-resolver beforeRender -> getDefaultPanel). HA's "No access"
  // screen appears only when they have no dashboard at all, which `noAccess`
  // reports. Reads the attempt `attemptToOpen` watched, plus where they are now.
  async keptOut(ctx: VerbContext, body?: { screen?: string }) {
    const screen = screenNamed(body?.screen);
    const attempt = ctx.state.get('haOpenAttempt') as OpenAttempt | undefined;
    if (attempt?.screen !== screen.name) {
      throw new Error(`No attempt to open ${screen.name} was recorded: an earlier step must open it through attemptToOpen(ctx, '${screen.name}', ...) in drivers/web/home.ts, e.g. "Casey opens ${screen.name}"`);
    }
    const now = await until<Where>(ctx, whereProjection(screen, 'settled'), 'Check where Home Assistant left them', 10_000, ['screenShown', 'adminPage']);
    await capture(ctx, `Kept out of ${screen.name}`);
    const contentShown = attempt.contentEverShown === true || now.ever.screenShown === true || now.ever.adminPage === true;
    return {
      screen: screen.name,
      contentNeverShown: !contentShown,
      onDashboard: now.data?.onDashboard === true,
      noAccessScreen: now.data?.noAccess === true,
      path: now.data?.path ?? null,
    };
  },

  // A device's state as Home Assistant reports it over REST, polled until it
  // matches or 10 s pass (a UI change reaches HA's state machine
  // asynchronously). Observation only: see `observe`.
  async deviceState(ctx: VerbContext, body?: { device?: string; state?: string }) {
    const device = body?.device;
    if (!device) throw new Error('deviceState needs the device name');
    const expectation = expectationFor(body?.state);
    const seen = await observe<{ count: number; entity: string | null; state: string | null; detail: string | null }>(
      ctx,
      '/api/states',
      deviceProjection(device, expectation),
      `Read "${device}" in Home Assistant`,
    );
    return {
      device,
      expected: String(body?.state),
      reachable: seen.reachable,
      found: seen.data?.count === 1,
      matching: seen.data?.count ?? 0,
      entity: seen.data?.entity ?? null,
      actual: seen.data?.detail ?? null,
      matches: seen.satisfied,
    };
  },
};

export const verbsMeta = {
  use: { title: 'Pick the Home Assistant instance' },
  open: { title: 'Open Home Assistant' },
  signIn: { title: 'Sign in' },
  reload: { title: 'Reload the page' },
  restart: { title: 'Restart Home Assistant' },
  openScreen: { title: 'Open a screen by name' },
  openOverviewCard: { title: 'Open a card on the Overview' },
  onScreen: { title: 'Check which screen is showing' },
  keptOut: { title: 'Check they were kept out' },
  deviceState: { title: "Read a device's state in Home Assistant" },
};
