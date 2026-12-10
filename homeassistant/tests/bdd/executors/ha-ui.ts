import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';

import type {
  Diagnostic,
  ExecutorContext,
  InteractionAction,
  InteractionExecutorFactory,
  JsonObject,
  RawOf,
} from '@sageox/attest';

// Why this executor exists: Home Assistant's frontend is Lit web components,
// so almost every control lives inside nested open shadow roots. Attest's
// deterministic `web` click/fill (as of the release the suite was written on) resolve targets with the MAIN
// document's querySelectorAll and hit-test with document.elementFromPoint, by
// design (no shadow piercing), so they cannot reach HA's controls. The
// LLM-driven `act` can, but costs tokens and is not repeatable enough to
// replay a regression on two versions and trust the difference.
//
// This executor resolves targets through every open shadow root, then drives
// them with TRUSTED input over CDP (Input.dispatchMouseEvent / insertText /
// dispatchKeyEvent), never element.click(). That distinction is load-bearing:
// a scripted click can fire handlers on a control a person could not press
// (a disabled button), which would turn a real regression green.

/** A control, found by CSS in the document and every open shadow root. */
export interface HaTarget extends JsonObject {
  /** CSS matched inside each root separately (a selector never spans a root). */
  css: string;
  /** Keep only matches with a line of visible text equal to this exactly. */
  text: string | null;
  /** Keep only matches whose visible text contains this. */
  textIncludes: string | null;
  /** Search only inside the first element (deep) matching this CSS. */
  within: string | null;
}

export type HaUiAction = InteractionAction<
  'ha-ui',
  | 'origin'
  | 'wait'
  | 'press'
  | 'type'
  | 'paste'
  | 'read'
  | 'until'
  | 'reload'
  | 'observe'
  | 'hover'
  | 'drag'
  | 'slide'
  | 'wheel'
  | 'viewport'
  | 'attach'
  | 'key',
  JsonObject,
  JsonObject
>;

/** A point inside a target's box, as fractions of its width and height ({x: 0.5, y: 0.5} is the center). */
export interface HaFraction extends JsonObject {
  x: number;
  y: number;
}

/** Keys a person can hold while turning the mouse wheel. */
export type HaModifier = 'Alt' | 'Control' | 'Meta' | 'Shift';

/** Named keys `key` can press: the ones HA's forms, menus and charts listen for. */
export type HaKey =
  | 'Enter'
  | 'Escape'
  | 'Tab'
  | 'Backspace'
  | 'Delete'
  | 'Space'
  | 'ArrowUp'
  | 'ArrowDown'
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'Home'
  | 'End'
  | 'PageUp'
  | 'PageDown';

// Where every file under tests/bdd/acceptance/fixtures/ lands inside a session
// (attest.server.ts declares them as session fixtures, read-only). `attach`
// only ever hands the browser a file from here: what a scenario uploads ships
// with the corpus, never from the internet or the host.
export const FIXTURE_DIR = '/ha-fixtures';
// A fixture is named by its bare file name: no directories, so a payload can
// never point the browser at another path in the session.
const FIXTURE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

// `attach` with `download` hands the browser a file it downloaded earlier in
// the same session instead of a fixture. The session browser saves downloads
// in /tmp (its HOME has no Downloads folder), and because Home Assistant is
// plain HTTP, Chromium keeps each one under its in-progress name
// (.org.chromium.Chromium.XXXXXX), waiting for an "insecure download" answer
// a headless browser cannot give; those bytes are the whole file HA served
// (drivers/web/logs.ts reads them the same way). Each scenario has its own
// session, so every such file in /tmp came from this scenario.
const DOWNLOAD_DIR = '/tmp';
const IN_PROGRESS_DOWNLOAD = /^\.org\.chromium\.Chromium\.\w+$/;
// Where a download is copied under the name a person's browser would have
// saved it, so the page sees a real file name (HA's backup upload, for one,
// refuses anything not named *.tar).
const UPLOAD_DIR = '/tmp/attest-uploads';
// A download still being written grows between looks. A file whose size held
// for this long, after its first byte landed, is complete: Chromium writes a
// local HA response in far smaller gaps.
const DOWNLOAD_SETTLED_MS = 1_000;
// How long to wait for the download to appear and settle: a backup of a demo
// instance is a few MB from a container on the same host.
const DOWNLOAD_WAIT_MS = 30_000;

/** The newest non-empty file this session's browser downloaded, once its size stops changing; null if none appears. */
async function settledDownload(signal: AbortSignal): Promise<{ path: string; bytes: number } | null> {
  const deadline = Date.now() + DOWNLOAD_WAIT_MS;
  let last: { path: string; bytes: number; since: number } | null = null;
  while (Date.now() < deadline) {
    signal.throwIfAborted();
    const newest = readdirSync(DOWNLOAD_DIR, { withFileTypes: true })
      .filter((entry) => entry.isFile() && IN_PROGRESS_DOWNLOAD.test(entry.name))
      .map((entry) => {
        const path = `${DOWNLOAD_DIR}/${entry.name}`;
        const stat = statSync(path);
        return { path, bytes: stat.size, modified: stat.mtimeMs };
      })
      .filter((file) => file.bytes > 0)
      .sort((a, b) => b.modified - a.modified)[0];
    if (newest) {
      if (last && last.path === newest.path && last.bytes === newest.bytes) {
        if (Date.now() - last.since >= DOWNLOAD_SETTLED_MS) return { path: newest.path, bytes: newest.bytes };
      } else {
        last = { path: newest.path, bytes: newest.bytes, since: Date.now() };
      }
    }
    await sleep(POLL_MS);
  }
  return null;
}

// Session env is readable only by executors (resources.env), never by driver
// verbs, so slot URLs and owner credentials are resolved here. Credentials are
// typed straight from env and never enter a driver, a payload or a result.
const SLOT_ENV: Record<string, string> = {
  fresh: 'HA_URL_FRESH',
  onboarding: 'HA_URL_ONBOARDING',
  ready: 'HA_URL_READY',
  // The Home Assistant OS VM (scripts/haos.sh), with its own owner.
  supervised: 'HA_URL_SUPERVISED',
};
const TYPEABLE_ENV = new Set([
  'HA_OWNER_USERNAME',
  'HA_OWNER_PASSWORD',
  'HA_MEMBER_USERNAME',
  'HA_MEMBER_PASSWORD',
  'HA_SUPERVISED_USERNAME',
  'HA_SUPERVISED_PASSWORD',
]);

// The only REST reads `observe` may make, with the owner's long-lived token
// (HA_OBSERVER_TOKEN). GET only, on a fixed list: the token carries full admin
// rights, and this channel exists to check what HA reports, never to change
// it. Every change a scenario makes goes through the UI.
const OBSERVABLE_PATHS = new Set(['/api/states', '/api/config']);
// Each poll makes HA serialize every entity; 250 ms keeps a 10 s check to
// ~40 reads while still noticing a change within a quarter second.
const OBSERVE_POLL_MS = 250;

interface PageRequest {
  op: 'present' | 'locate' | 'focus' | 'verify' | 'paste' | 'read' | 'slider';
  target?: HaTarget;
  text?: string;
  project?: string;
  /** locate: the point to aim at inside the target (default its center). */
  at?: HaFraction | null;
  /** locate: false never scrolls; an off-screen point is then `off-screen`. */
  scroll?: boolean;
  /** locate: false accepts a disabled control (pointing at or scrolling over one is allowed). */
  enabled?: boolean;
  /** focus: false keeps a text field's value and caret as they are (`key`); `type` selects all to replace it. */
  select?: boolean;
}

// --- Gestures: tuned against HA 2026.11's SortableJS lists, Hammer.js
// sliders and ECharts charts. Each value is what a person's hand does at
// its slowest relevant library threshold; shrinking one makes that library
// read the gesture as something else.
//
// A press held this long before moving, as a person's grab is: libraries that
// arm a drag only after a press delay (SortableJS `delay`, up to 100 ms in HA)
// would otherwise see a click-and-scrub instead of a drag.
const DRAG_HOLD_MS = 150;
// Intermediate moves between the two ends. Every library here starts a drag
// only once the pointer has travelled past a 5-10 px threshold and then tracks
// it; ten steps keep each one small enough to be followed, not jumped.
const DRAG_STEPS = 10;
// One frame per step, so each move is rendered before the next one lands.
const DRAG_STEP_MS = 16;
// Rest over the destination before letting go: SortableJS reorders on
// dragover with a 150 ms animation, and a drop mid-animation lands on the
// slot the item was passing, not the one under the pointer.
const DRAG_DWELL_MS = 200;
// Hammer.js (HA's ha-control-slider) recognizes a pan only after 10 px of
// travel, and a tap only when it is quick. A shorter slide is therefore
// neither: it is done as a click at the value instead.
const MIN_SLIDE_PX = 12;
// How long a slider gets to report the value it settled on after release
// (it may round, snap to its step, or wait for Home Assistant to answer).
const SLIDER_SETTLE_MS = 2_000;
// One wheel notch, in CSS pixels (Chromium's own notch is 100 on Linux), and
// the gap between notches: ECharts throttles wheel zoom to one step per
// 100 ms, so faster notches would be merged into one.
const WHEEL_NOTCH_PX = 100;
const WHEEL_GAP_MS = 120;
// A file chooser opens synchronously from the click that asks for it; 5 s
// covers a loaded session without hiding a control that never opens one.
const CHOOSER_WAIT_MS = 5_000;
// The smallest and largest viewport `viewport` accepts: a small phone held
// upright, and a 4K desktop. Outside that a scenario is not about a screen
// anyone uses.
const VIEWPORT_MIN = { width: 240, height: 320 };
const VIEWPORT_MAX = { width: 3840, height: 2160 };
// `text` is what a key types: Enter and Space must carry it, or the browser
// sends keydown without the keypress that submits a form or presses a button.
const NAMED_KEYS: Readonly<Record<HaKey, { key: string; code: string; keyCode: number; text?: string }>> = {
  Enter: { key: 'Enter', code: 'Enter', keyCode: 13, text: '\r' },
  Escape: { key: 'Escape', code: 'Escape', keyCode: 27 },
  Tab: { key: 'Tab', code: 'Tab', keyCode: 9 },
  Backspace: { key: 'Backspace', code: 'Backspace', keyCode: 8 },
  Delete: { key: 'Delete', code: 'Delete', keyCode: 46 },
  Space: { key: ' ', code: 'Space', keyCode: 32, text: ' ' },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 },
  Home: { key: 'Home', code: 'Home', keyCode: 36 },
  End: { key: 'End', code: 'End', keyCode: 35 },
  PageUp: { key: 'PageUp', code: 'PageUp', keyCode: 33 },
  PageDown: { key: 'PageDown', code: 'PageDown', keyCode: 34 },
};
// Upper bound on presses per action: enough to step through a chart or a long
// menu, small enough that a wrong count fails fast instead of spinning.
const MAX_KEY_PRESSES = 50;

// Chromium's key identities for the modifiers a wheel or key gesture may hold,
// and CDP's `modifiers` bit for each.
const MODIFIER_KEYS: Readonly<Record<HaModifier, { key: string; code: string; keyCode: number; bit: number }>> = {
  Alt: { key: 'Alt', code: 'AltLeft', keyCode: 18, bit: 1 },
  Control: { key: 'Control', code: 'ControlLeft', keyCode: 17, bit: 2 },
  Meta: { key: 'Meta', code: 'MetaLeft', keyCode: 91, bit: 4 },
  Shift: { key: 'Shift', code: 'ShiftLeft', keyCode: 16, bit: 8 },
};

// The default budget for a target to become uniquely visible, enabled and
// unobscured. HA renders most screens in well under a second; 10 s absorbs a
// cold first paint in a freshly booted microVM without hiding a real hang.
const DEFAULT_TIMEOUT_MS = 10_000;
const POLL_MS = 150;

// HA's own "Unable to connect to Home Assistant. Retrying in N seconds... Retry
// now" screen (ha-init-page in its error state) appears when a page's FIRST
// websocket connect fails. Under host load the session VM's forward to the
// host sometimes drops that connect while HA itself is fine, so `wait`, `read`
// and an opted-in `until` press HA's Retry now, as a person would, instead of
// waiting out HA's 60 s countdown. Two presses ride out a blip that outlasts
// one reload; more would hide a forward that is really down, which must fail
// fast and loudly. Every press is reported as an `ha-ui.reconnected` warning.
const MAX_RECONNECTS = 2;
// The screen's only button. No text match: HA localizes its label once
// translations load. Releases before the ha-button rewrite drew mwc-button.
const RETRY_NOW: HaTarget = { css: 'ha-button, mwc-button', text: null, textIncludes: null, within: 'ha-init-page' };
// After Retry now: has a new document loaded, and has its frontend connected
// (or failed again; the page agent adds `lost` to every read)?
const AFTER_RETRY = `() => {
  const root = document.querySelector('home-assistant');
  return {
    origin: performance.timeOrigin,
    ready: document.readyState,
    appShell: !!root,
    connected: !!(root && root.hass && root.hass.connected),
    path: location.pathname,
  };
}`;

// A reload the page cancels is pressed again, up to this many presses in all.
// One cancellation can be a navigation landing at the same moment; a page
// that cancels every reload must fail loudly, not be retried until the
// budget runs out.
const MAX_RELOAD_ATTEMPTS = 3;
// The document after a reload, as `reload` judges it (see reloadedVia).
const RELOADED = `(ha) => {
  const root = document.querySelector('home-assistant');
  return {
    origin: performance.timeOrigin,
    ready: document.readyState,
    appShell: !!root,
    connected: !!(root && root.hass && root.hass.connected),
    drawn: !!root && ha.deepAll('home-assistant-main').some(ha.visible),
  };
}`;

/**
 * Whether a NEW document has finished reloading, and by which signal. The
 * load event (`complete`) waits for every subresource, which under a loaded
 * host can trail far behind what the person sees; so HA's own signal counts
 * too: the HTML is parsed, the frontend is connected and has drawn its shell.
 * Pages that are not HA's app (sign-in) count once parsed. A page whose
 * frontend never connects meets none of these, so a real hang still fails.
 */
function reloadedVia(now: JsonObject): 'load' | 'app-ready' | 'parsed' | null {
  if (now.ready === 'complete') return 'load';
  if (now.ready !== 'interactive') return null;
  if (now.appShell !== true) return 'parsed';
  return now.connected === true && now.drawn === true ? 'app-ready' : null;
}

/**
 * Runs IN THE PAGE (serialized with toString), so it must be self-contained.
 * Returns plain JSON only; never returns an input's value, which may be a
 * password.
 */
export function pageAgent(request: PageRequest): JsonObject {
  const roots = (start: Document | ShadowRoot | Element): (Document | ShadowRoot | Element)[] => {
    const found: (Document | ShadowRoot | Element)[] = [start];
    // A scope element's own shadow tree is part of its scope.
    if (start instanceof Element && start.shadowRoot) found.push(start.shadowRoot);
    for (let i = 0; i < found.length; i += 1) {
      for (const element of found[i].querySelectorAll('*')) {
        if (element.shadowRoot) found.push(element.shadowRoot);
      }
    }
    return found;
  };
  const deepAll = (css: string, scope: Document | ShadowRoot | Element = document): Element[] => {
    const matches: Element[] = [];
    for (const root of roots(scope)) {
      if (root instanceof Element && root.matches(css)) matches.push(root);
      for (const element of root.querySelectorAll(css)) matches.push(element);
    }
    return [...new Set(matches)];
  };
  const visible = (element: Element): boolean => {
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && element.checkVisibility({ visibilityProperty: true });
  };
  // Walks the FLAT tree, i.e. what is drawn inside what: a slotted node's
  // parent is its slot, and a shadow root's parent is its host. So an icon
  // slotted into a <button> (ha-button, ha-icon-button) is inside that button,
  // and a click landing on the icon is a click on the button. Something drawn
  // on top (a dialog, a scrim) is never in the target's flat subtree.
  const composedContains = (ancestor: Element, node: Node | null): boolean => {
    for (let current: Node | null = node; current; ) {
      if (current === ancestor) return true;
      const slot = current instanceof Element || current instanceof Text ? current.assignedSlot : null;
      current = slot ?? current.parentNode ?? (current instanceof ShadowRoot ? current.host : null);
    }
    return false;
  };
  const disabled = (element: Element): boolean => {
    for (let current: Node | null = element; current; ) {
      if (current instanceof Element) {
        if (current.hasAttribute('disabled') || current.getAttribute('aria-disabled') === 'true') return true;
      }
      current = current.parentNode ?? (current instanceof ShadowRoot ? current.host : null);
    }
    // A host can be enabled while the native control it renders is not.
    const inner = element.shadowRoot?.querySelector('button, input, textarea');
    return inner instanceof HTMLButtonElement || inner instanceof HTMLInputElement || inner instanceof HTMLTextAreaElement
      ? inner.disabled
      : false;
  };
  const deepHit = (x: number, y: number): Element | null => {
    let hit = document.elementFromPoint(x, y);
    while (hit?.shadowRoot) {
      const inner = hit.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === hit) break;
      hit = inner;
    }
    return hit;
  };
  // innerText stops at shadow roots, so a component that draws its own label
  // (an Overview summary card's name lives in ha-tile-info's shadow tree)
  // would never match `text`. The visible text of the target's nested shadow
  // trees counts too; slotted light-DOM text is already in innerText.
  const lines = (element: Element): string[] => {
    const nested = roots(element)
      .filter((root): root is ShadowRoot => root instanceof ShadowRoot)
      .flatMap((root) => [...root.children])
      .filter((child) => child.checkVisibility({ visibilityProperty: true }))
      .map((child) => (child as HTMLElement).innerText ?? '');
    return [(element as HTMLElement).innerText ?? '', ...nested]
      .flatMap((text) => text.split('\n'))
      .map((line) => line.trim())
      .filter(Boolean);
  };
  const resolve = (target: HaTarget): { element?: Element; status: string; count: number; seen: number; samples: string[] } => {
    // Containers are not visibility-filtered: dialog hosts are often 0x0
    // because their content renders in the top layer.
    const scopes: (Document | Element)[] = target.within ? deepAll(target.within) : [document];
    const matched = [...new Set(scopes.flatMap((scope) => deepAll(target.css, scope)))];
    let candidates = matched.filter(visible);
    // Any line, not just the first: a list row renders a headline and a
    // supporting line, and their innerText order is not guaranteed.
    if (target.text !== null) candidates = candidates.filter((element) => lines(element).includes(target.text as string));
    if (target.textIncludes !== null) {
      candidates = candidates.filter((element) => lines(element).join(' ').includes(target.textIncludes as string));
    }
    const seen = matched.length;
    // What the selector did match, so a failure says why it was rejected.
    const samples = matched.slice(0, 3).map((element) => `${visible(element) ? 'visible' : 'hidden'} "${lines(element).join(' | ').slice(0, 60)}"`);
    if (candidates.length === 0) return { status: 'missing', count: 0, seen, samples };
    if (candidates.length > 1) return { status: 'ambiguous', count: candidates.length, seen, samples };
    return { element: candidates[0], status: 'ready', count: 1, seen, samples };
  };
  const deepActive = (): Element | null => {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return active;
  };
  const helpers = { deepAll, visible, disabled, text: (element: Element) => (element as HTMLElement).innerText?.trim() ?? '' };
  // HA's "Unable to connect ... Retry now" screen (see MAX_RECONNECTS). Current
  // releases draw ha-init-page in the launch screen, in the light DOM; older
  // ones inside <home-assistant>'s shadow root. Two lookups, no deep walk, so
  // asking on every poll costs nothing.
  const connectionLost = (): boolean => {
    const page = document.querySelector('ha-init-page') ?? document.querySelector('home-assistant')?.shadowRoot?.querySelector('ha-init-page');
    return !!page && (page as Element & { error?: unknown }).error === true && page.checkVisibility({ visibilityProperty: true });
  };

  if (request.op === 'read') {
    // Authored projection source from a driver: `(ha) => ({ ... })`.
    const project = (0, eval)(`(${request.project})`) as (ha: typeof helpers) => JsonObject;
    return { data: project(helpers), lost: connectionLost() };
  }

  const found = resolve(request.target as HaTarget);
  // A wait only needs the screen to show the target; uniqueness is not its business.
  if (request.op === 'present') {
    const status = found.status === 'missing' ? 'missing' : 'ready';
    return { status, count: found.count, seen: found.seen, samples: found.samples, lost: status === 'missing' && connectionLost() };
  }
  if (!found.element) return { status: found.status, count: found.count, seen: found.seen, samples: found.samples };
  const element = found.element;

  // A point at fractions of a box, kept half a pixel inside it: a point on the
  // very edge can hit the neighbor instead.
  const pointIn = (box: DOMRect, at: { x: number; y: number }) => ({
    x: Math.min(box.right - 0.5, Math.max(box.left + 0.5, box.left + box.width * at.x)),
    y: Math.min(box.bottom - 0.5, Math.max(box.top + 0.5, box.top + box.height * at.y)),
  });
  // Brings `element` on screen only when it is off screen, clipped or covered
  // at `at`: scrolling the page behind an open dialog (an entity picker) moves
  // what the dialog is anchored to, and typing or picking in it then misses.
  const aim = (on: Element, at: { x: number; y: number }, scroll: boolean): JsonObject => {
    const spotNow = () => {
      const box = on.getBoundingClientRect();
      const onScreen = box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight && box.right <= innerWidth;
      return { onScreen, ...pointIn(box, at) };
    };
    let spot = spotNow();
    if (scroll && (!spot.onScreen || !composedContains(on, deepHit(spot.x, spot.y)))) {
      on.scrollIntoView({ block: 'center', inline: 'center' });
      spot = spotNow();
    }
    // Only a caller that forbade scrolling hears `off-screen`; a scrolled
    // target that still cannot be hit stays `not-hit`, as it always was.
    if (!scroll && (spot.x < 0 || spot.y < 0 || spot.x >= innerWidth || spot.y >= innerHeight)) return { status: 'off-screen', count: 1 };
    if (!composedContains(on, deepHit(spot.x, spot.y))) return { status: 'not-hit', count: 1 };
    return { status: 'ready', count: 1, x: spot.x, y: spot.y };
  };

  if (request.op === 'locate') {
    if (request.enabled !== false && disabled(element)) return { status: 'disabled', count: 1 };
    return aim(element, request.at ?? { x: 0.5, y: 0.5 }, request.scroll !== false);
  }
  if (request.op === 'slider') {
    // The element that carries the range: the target itself, or the slider it
    // draws (ha-control-slider's host carries aria-value*, its track is a
    // role=slider div; a native range input carries min/max/value).
    const ranged = (el: Element) => el.getAttribute('role') === 'slider' || el.hasAttribute('aria-valuemax') || (el instanceof HTMLInputElement && el.type === 'range');
    const track = ranged(element) ? element : deepAll('[role="slider"], input[type="range"]', element).find(visible);
    if (!track) return { status: 'no-slider', count: 1 };
    if (disabled(element) || disabled(track)) return { status: 'disabled', count: 1 };
    const native = track instanceof HTMLInputElement ? track : null;
    const number = (attribute: string, fallback: string | undefined) => {
      const raw = track.getAttribute(attribute) ?? fallback ?? null;
      const value = raw === null || raw === '' ? NaN : Number(raw);
      return Number.isFinite(value) ? value : null;
    };
    const min = number('aria-valuemin', native?.min);
    const max = number('aria-valuemax', native?.max);
    if (min === null || max === null || max <= min) return { status: 'no-range', count: 1 };
    const spot = aim(track, { x: 0.5, y: 0.5 }, true);
    if (spot.status !== 'ready') return spot;
    const box = track.getBoundingClientRect();
    return {
      status: 'ready',
      count: 1,
      left: box.left,
      top: box.top,
      width: box.width,
      height: box.height,
      vertical: track.getAttribute('aria-orientation') === 'vertical',
      min,
      max,
      now: number('aria-valuenow', native?.value),
    };
  }
  if (request.op === 'focus') {
    (element as HTMLElement).focus();
    if (request.select !== false && (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) element.select();
    return { status: composedContains(element, deepActive()) ? 'ready' : 'not-focused', count: 1 };
  }
  if (request.op === 'verify') {
    const value = (element as HTMLInputElement).value;
    return { status: 'ready', count: 1, matches: value === request.text };
  }
  // op === 'paste': the browser has no trusted way to paste without the OS
  // clipboard, so this is the one synthetic event. Editors (CodeMirror)
  // insert the event's clipboardData exactly as they would a real paste.
  const data = new DataTransfer();
  data.setData('text/plain', request.text ?? '');
  const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true, composed: true });
  const into = deepActive() ?? element;
  into.dispatchEvent(event);
  return { status: 'ready', count: 1, handled: event.defaultPrevented };
}

// The session's main-frame CDP session. `on`/`off` are optional in Attest's
// own type (a page double may lack them); the real session has both. Only the
// gestures that must hear the browser back (a native drag starting, a file
// chooser opening) use them.
type Cdp = {
  send(method: string, params?: Record<string, unknown>): Promise<Record<string, unknown>>;
  on?(event: string, handler: (params: unknown) => void): void;
  off?(event: string, handler: (params: unknown) => void): void;
};

interface Point {
  x: number;
  y: number;
}

const NAVIGATION_RACE = /Execution context was destroyed|Cannot find context with specified id|Inspected target navigated/i;

async function evaluate(cdp: Cdp, request: PageRequest): Promise<JsonObject> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const out = await cdp.send('Runtime.evaluate', {
        expression: `(${pageAgent.toString()})(${JSON.stringify(request)})`,
        returnByValue: true,
        awaitPromise: true,
      });
      const details = out.exceptionDetails as { exception?: { className?: string; description?: string } } | undefined;
      if (details) {
        const description = details.exception?.description ?? '';
        if (NAVIGATION_RACE.test(description) && attempt < 4) continue;
        // Only the class name: a page exception text can carry page content.
        throw new Error(`ha-ui page agent threw ${details.exception?.className ?? 'an exception'}`);
      }
      return ((out.result as { value?: unknown })?.value ?? {}) as JsonObject;
    } catch (error) {
      if (error instanceof Error && NAVIGATION_RACE.test(error.message) && attempt < 4) {
        await sleep(POLL_MS);
        continue;
      }
      throw error;
    }
  }
}

/**
 * One read projection that tolerates the page being mid-navigation (a reload,
 * HA's own redirects): a destroyed context reads as "nothing yet", not a fault.
 * `lost` says whether HA's "Unable to connect" screen was showing.
 */
async function settledRead(cdp: Cdp, project: string): Promise<{ data: JsonObject; lost: boolean } | null> {
  try {
    const out = await evaluate(cdp, { op: 'read', project });
    const data = (out.data as JsonObject | null) ?? null;
    return data ? { data, lost: out.lost === true } : null;
  } catch (error) {
    if (error instanceof Error && NAVIGATION_RACE.test(error.message)) return null;
    throw error;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Poll until the target is uniquely visible, enabled and unobscured (by
 * default at its center). `options` aims elsewhere in it, forbids scrolling,
 * or accepts a disabled control; `op: 'slider'` reads a slider's geometry.
 */
async function locate(
  cdp: Cdp,
  target: HaTarget,
  timeoutMs: number,
  signal: AbortSignal,
  options: { op?: 'locate' | 'slider'; at?: HaFraction | null; scroll?: boolean; enabled?: boolean } = {},
) {
  const request: PageRequest = { op: options.op ?? 'locate', target, at: options.at ?? null, scroll: options.scroll, enabled: options.enabled };
  const deadline = Date.now() + timeoutMs;
  let last: JsonObject = { status: 'missing', count: 0 };
  while (Date.now() < deadline) {
    signal.throwIfAborted();
    last = await evaluate(cdp, request);
    if (last.status === 'ready') {
      // Two reads 2 frames apart: a control mid-animation must not be clicked
      // where it was, only where it settled.
      await sleep(50);
      const again = await evaluate(cdp, request);
      const settled = ['x', 'y', 'left', 'top', 'width', 'height'].every((key) => again[key] === last[key]);
      if (again.status === 'ready' && settled) return again;
      last = again;
    }
    await sleep(POLL_MS);
  }
  return last;
}

function mouse(cdp: Cdp, type: 'mouseMoved' | 'mousePressed' | 'mouseReleased', at: Point, held: boolean) {
  return cdp.send('Input.dispatchMouseEvent', {
    type,
    x: at.x,
    y: at.y,
    // A move with the button down is a drag; the browser reads `buttons`.
    button: held || type !== 'mouseMoved' ? 'left' : 'none',
    buttons: held ? 1 : 0,
    ...(type === 'mouseMoved' ? {} : { clickCount: 1 }),
  });
}

/**
 * One trusted press-move-release from `from` to `to`. A page that starts a
 * native HTML drag (SortableJS lists do) gets it through Chromium's drag
 * interception: the browser hands back the drag data and the remaining moves
 * and the drop are dispatched as real drag events. Pointer-driven widgets
 * (sliders, canvases) never start one and just see the mouse. Either way every
 * event is the browser's own, so a control that refuses a person refuses this.
 */
async function dragGesture(cdp: Cdp, from: Point, to: Point, signal: AbortSignal): Promise<{ nativeDrag: boolean }> {
  const dragData: unknown[] = [];
  const onIntercepted = (params: unknown) => dragData.push((params as { data?: unknown }).data);
  const intercept = typeof cdp.on === 'function';
  if (intercept) {
    cdp.on?.('Input.dragIntercepted', onIntercepted);
    await cdp.send('Input.setInterceptDrags', { enabled: true });
  }
  let pressed = false;
  let dragging = false;
  const step = async (at: Point) => {
    if (!dragging && dragData.length > 0) {
      dragging = true;
      await cdp.send('Input.dispatchDragEvent', { type: 'dragEnter', x: at.x, y: at.y, data: dragData[0] });
    }
    if (dragging) await cdp.send('Input.dispatchDragEvent', { type: 'dragOver', x: at.x, y: at.y, data: dragData[0] });
    else await mouse(cdp, 'mouseMoved', at, true);
  };
  try {
    await mouse(cdp, 'mouseMoved', from, false);
    await mouse(cdp, 'mousePressed', from, true);
    pressed = true;
    await sleep(DRAG_HOLD_MS);
    for (let i = 1; i <= DRAG_STEPS; i += 1) {
      signal.throwIfAborted();
      await step({ x: from.x + ((to.x - from.x) * i) / DRAG_STEPS, y: from.y + ((to.y - from.y) * i) / DRAG_STEPS });
      await sleep(DRAG_STEP_MS);
    }
    await sleep(DRAG_DWELL_MS);
    // Over the destination once more: a drag that began on the last move has
    // not entered it yet, and a drop needs a fresh dragover where it lands.
    await step(to);
    if (dragging) await cdp.send('Input.dispatchDragEvent', { type: 'drop', x: to.x, y: to.y, data: dragData[0] });
    await mouse(cdp, 'mouseReleased', to, false);
    pressed = false;
  } finally {
    // Never leave the button held down for the next step, even on abort.
    if (pressed) await mouse(cdp, 'mouseReleased', to, false).catch(() => undefined);
    if (intercept) {
      await cdp.send('Input.setInterceptDrags', { enabled: false }).catch(() => undefined);
      cdp.off?.('Input.dragIntercepted', onIntercepted);
    }
  }
  return { nativeDrag: dragging };
}

/** Where a value sits on a slider's track (the slider op's geometry). */
function sliderPoint(slider: JsonObject, value: number): Point {
  const [left, top, width, height] = [slider.left, slider.top, slider.width, slider.height].map(Number);
  const min = Number(slider.min);
  const max = Number(slider.max);
  const fraction = Math.min(1, Math.max(0, (value - min) / (max - min)));
  // Half a pixel inside the track, as the page agent's points are.
  const inside = (start: number, size: number, offset: number) => Math.min(start + size - 0.5, Math.max(start + 0.5, start + offset));
  // A vertical slider fills from the bottom (HA's big brightness slider).
  return slider.vertical === true
    ? { x: left + width / 2, y: inside(top, height, height * (1 - fraction)) }
    : { x: inside(left, width, width * fraction), y: top + height / 2 };
}

function describe(target: HaTarget): string {
  const parts = [target.css];
  if (target.text !== null) parts.push(`text="${target.text}"`);
  if (target.textIncludes !== null) parts.push(`text~="${target.textIncludes}"`);
  if (target.within) parts.push(`within ${target.within}`);
  return parts.join(' ');
}

export const createHaUiExecutor: InteractionExecutorFactory<JsonObject, HaUiAction> = (_config, resources) => {
  // The session's one browser, shared with the built-in web executor; no
  // second browser is launched.
  const browser = resources.require('browser') as unknown as { dryRun: boolean; page: { cdpSession: Cdp | null } };
  const env = resources.env as Readonly<Record<string, string | undefined>>;
  // The window the session opened with, read before `viewport` first resizes
  // it, so `viewport` with no size puts back exactly that (Attest's browser
  // already runs under a metrics override, so clearing overrides would not).
  // One executor instance lives per session, so this never leaks across.
  let openingViewport: { width: number; height: number; scale: number } | null = null;

  async function press(cdp: Cdp, target: HaTarget, timeoutMs: number, signal: AbortSignal) {
    const spot = await locate(cdp, target, timeoutMs, signal);
    if (spot.status !== 'ready') return spot;
    const point = { x: spot.x, y: spot.y };
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
    return spot;
  }

  /**
   * Press HA's own Retry now on its "Unable to connect" screen (HA reloads the
   * page), then wait until `deadline` for the new page's frontend to connect,
   * fail again, or turn out not to be HA's app shell (a sign-in redirect).
   * Returns the warning that records it; never throws for an outcome.
   */
  async function retryConnection(cdp: Cdp, deadline: number, signal: AbortSignal, attempt: number, label: string): Promise<Diagnostic> {
    const started = Date.now();
    const before = await settledRead(cdp, AFTER_RETRY);
    const path = String(before?.data.path ?? '?');
    const spot = await press(cdp, RETRY_NOW, Math.max(1, Math.min(deadline - Date.now(), DEFAULT_TIMEOUT_MS)), signal);
    let outcome = `Retry now could not be pressed (${String(spot.status)})`;
    if (spot.status === 'ready') {
      outcome = 'the page did not reload before the step ran out of time';
      while (Date.now() < deadline) {
        signal.throwIfAborted();
        const now = await settledRead(cdp, AFTER_RETRY);
        if (now && now.data.origin !== before?.data.origin && now.data.ready === 'complete') {
          outcome = 'the page reloaded but had not connected when the step ran out of time';
          if (now.lost) {
            outcome = 'it still could not connect';
            break;
          }
          if (now.data.connected === true || now.data.appShell !== true) {
            outcome = now.data.connected === true ? 'it connected again' : `the reload left Home Assistant's app (now on ${String(now.data.path)})`;
            break;
          }
        }
        await sleep(POLL_MS);
      }
    }
    return {
      severity: 'warning',
      code: 'ha-ui.reconnected',
      message: `${label}: Home Assistant showed "Unable to connect" on ${path}, so its Retry now was pressed (reconnect ${attempt} of ${MAX_RECONNECTS}); ${outcome} after ${Date.now() - started} ms. The session lost its connection to Home Assistant: an infrastructure flake, not the behavior under test.`,
      detail: { attempt, maxAttempts: MAX_RECONNECTS, path, outcome, waitedMs: Date.now() - started },
    };
  }

  /** What an action that pressed Retry now adds to its outcome: the warnings, and a row label that says so. */
  function reconnected(reconnects: Diagnostic[], label: string) {
    if (reconnects.length === 0) return {};
    return {
      diagnostics: reconnects,
      subAction: { label: `${label} (Home Assistant showed "Unable to connect"; pressed its Retry now ${reconnects.length}x)` },
    };
  }

  return {
    id: 'ha-ui',
    async execute<A extends HaUiAction>(action: A, ctx: ExecutorContext) {
      ctx.signal.throwIfAborted();
      const payload = action.payload as {
        slot?: string;
        target?: HaTarget;
        text?: string;
        fromEnv?: string;
        project?: string;
        sticky?: unknown;
        path?: string;
        timeoutMs?: number | null;
        label?: string;
        /** wait/read: false skips pressing HA's Retry now. until: true opts in. */
        reconnect?: boolean;
        /** drag: the destination control, or else an offset in CSS px from the source. */
        to?: HaTarget | null;
        by?: { dx: number; dy: number } | null;
        /** drag: where in the destination to let go (default its center). */
        at?: HaFraction | null;
        /** slide: the value to set, in the slider's own units (its aria-valuenow scale). */
        value?: number;
        /** wheel: how far to turn it, in CSS px (negative deltaY is up), and keys held meanwhile. */
        deltaX?: number;
        deltaY?: number;
        modifiers?: HaModifier[];
        /** viewport: the size to show, or null for the size the session opened with. */
        size?: { width: number; height: number } | null;
        /** attach: the file name under tests/bdd/acceptance/fixtures/. */
        file?: string;
        /** origin: a port inside the instance's container; returns the address that reaches it from outside. */
        port?: number | string | null;
        /** attach: instead of a fixture, the newest file this session downloaded, uploaded under the name `as`. */
        download?: { as?: string } | null;
        /** key: which key, how many presses; `target` null sends them to whatever has focus. `modifiers` are held meanwhile. */
        key?: HaKey;
        times?: number;
      };
      if (action.kind === 'origin') {
        const name = SLOT_ENV[payload.slot ?? ''];
        const value = name ? env[name] : undefined;
        if (!value) throw new Error(`no URL for slot "${String(payload.slot)}": run scripts/${payload.slot === 'supervised' ? 'haos' : 'ha'}.sh up before attest exec`);
        if (payload.port === undefined || payload.port === null) return { status: 'completed', raw: { origin: value } as RawOf<A> };
        // The address that reaches `port` INSIDE the instance's container, as
        // a person outside would dial it: 8123 is the slot's own address; a
        // port the fixture forwards (HA_URL_<SLOT>_PORT_<n>, see
        // scripts/ha.sh HA_PORT_ALT) is its host port; any other port is the
        // same host at that port, where nothing forwards, so nothing answers.
        const port = Number(payload.port);
        if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new Error(`origin: "${String(payload.port)}" is not a port`);
        if (port === 8123) return { status: 'completed', raw: { origin: value, forwarded: true } as RawOf<A> };
        const forwarded = env[`${name}_PORT_${port}`];
        if (forwarded) return { status: 'completed', raw: { origin: forwarded, forwarded: true } as RawOf<A> };
        const url = new URL(value);
        url.port = String(port);
        return { status: 'completed', raw: { origin: url.origin, forwarded: false } as RawOf<A> };
      }
      if (action.kind === 'observe') {
        const path = String(payload.path ?? '');
        if (!OBSERVABLE_PATHS.has(path)) throw new Error(`observe may only read ${[...OBSERVABLE_PATHS].join(', ')}, not "${path}"`);
        // The observer token was minted on `ready`; no other slot has one.
        if (payload.slot !== 'ready') throw new Error(`observe reads the ready instance only, not "${String(payload.slot)}"`);
        const token = env.HA_OBSERVER_TOKEN;
        const base = env.HA_URL_READY;
        if (!token || !base) throw new Error('no observer token or ready URL: run scripts/ha.sh up before attest exec');
        // Driver-authored projection over the parsed JSON, evaluated here: the
        // matching logic (which entity, which attribute) stays in the driver.
        const project = (0, eval)(`(${payload.project ?? '(body) => ({ done: true, body })'})`) as (body: unknown) => JsonObject;
        const deadline = Date.now() + (payload.timeoutMs ?? DEFAULT_TIMEOUT_MS);
        let last: JsonObject | null = null;
        let reachable = false;
        do {
          ctx.signal.throwIfAborted();
          try {
            // Bounded by the deadline too: a request HA never answers must not
            // outlive the check.
            const signal = AbortSignal.any([ctx.signal, AbortSignal.timeout(Math.max(1, deadline - Date.now()))]);
            const response = await fetch(new URL(path, base), { headers: { authorization: `Bearer ${token}` }, signal });
            if (response.ok) {
              reachable = true;
              last = project(await response.json());
              if (last.done === true) break;
            }
          } catch (error) {
            // HA mid-restart refuses connections; keep polling until the deadline.
            if (ctx.signal.aborted) throw error;
          }
          await sleep(OBSERVE_POLL_MS);
        } while (Date.now() < deadline);
        return { status: 'completed', raw: { ok: true, reachable, satisfied: last?.done === true, data: last } as RawOf<A> };
      }

      const cdp = browser.page?.cdpSession;
      if (browser.dryRun || !cdp) throw new Error('ha-ui needs the real session browser (not --dry-run)');
      const timeoutMs = payload.timeoutMs ?? DEFAULT_TIMEOUT_MS;
      const target = payload.target as HaTarget;
      const label = payload.label ?? `ha-ui ${action.kind}`;
      const failed = (result: JsonObject, verb: string, which: HaTarget = target) => ({
        status: 'failed' as const,
        raw: { ok: false, reason: String(result.status) } as RawOf<A>,
        diagnostics: [
          {
            severity: 'error' as const,
            code: `ha-ui.${String(result.status)}`,
            // `seen` counts CSS matches before the visibility/text filters: 0
            // means the selector is wrong or the screen never came; >0 means
            // the control exists but is hidden, mislabeled or duplicated.
            message: `${verb} ${describe(which)}: target ${String(result.status)} after ${timeoutMs} ms (css matches=${String(result.seen ?? '?')}, accepted=${String(result.count ?? '?')}; first matches: ${Array.isArray(result.samples) ? result.samples.join('; ') : 'n/a'})`,
          },
        ],
      });
      // A gesture the page did not take, once its target was found.
      const refused = (reason: string, message: string) => ({
        status: 'failed' as const,
        raw: { ok: false, reason } as RawOf<A>,
        diagnostics: [{ severity: 'error' as const, code: `ha-ui.${reason}`, message }],
      });

      if (action.kind === 'reload') {
        // A real browser reload (what F5 does), not a goto: the current URL,
        // history entry and session storage stay; the document is rebuilt. A
        // new document's timeOrigin is the proof the reload happened.
        const before = await evaluate(cdp, { op: 'read', project: '() => ({ origin: performance.timeOrigin })' });
        const beforeOrigin = (before.data as JsonObject | null)?.origin;
        // A reload in flight can be cancelled: under load, another navigation
        // on the page can land while the reload's document is still on its
        // way (net::ERR_ABORTED; the old page simply stays). The browser then stops loading the main frame with the old
        // document still in place, which is the signal to press reload again.
        const mainFrame = await cdp
          .send('Page.getFrameTree')
          .then((tree) => (tree.frameTree as { frame?: { id?: string } } | undefined)?.frame?.id ?? null)
          .catch(() => null);
        let stopped = false;
        const onStopped = (params: unknown) => {
          if ((params as { frameId?: string }).frameId === mainFrame) stopped = true;
        };
        if (mainFrame && typeof cdp.on === 'function') cdp.on('Page.frameStoppedLoading', onStopped);
        const cancelled: Diagnostic[] = [];
        let attempts = 0;
        const pressReload = async () => {
          attempts += 1;
          // Events arrive in order, and every earlier read has returned, so a
          // stop seen from here on belongs to this reload.
          stopped = false;
          await cdp.send('Page.reload', { ignoreCache: false });
        };
        try {
          await pressReload();
          const deadline = Date.now() + timeoutMs;
          while (Date.now() < deadline) {
            ctx.signal.throwIfAborted();
            const now = (await settledRead(cdp, RELOADED))?.data;
            if (now && now.origin !== beforeOrigin) {
              const via = reloadedVia(now);
              if (via) return { status: 'completed', raw: { ok: true, reloaded: true, via, attempts } as RawOf<A>, ...(cancelled.length ? { diagnostics: cancelled } : {}) };
            } else if (stopped && now && attempts < MAX_RELOAD_ATTEMPTS) {
              cancelled.push({
                severity: 'warning',
                code: 'ha-ui.reload-cancelled',
                message: `${label}: the page cancelled the reload (reload ${attempts} of ${MAX_RELOAD_ATTEMPTS}; the browser stopped with the old page still showing), so it was pressed again, as a person would`,
                detail: { attempt: attempts, maxAttempts: MAX_RELOAD_ATTEMPTS },
              });
              await pressReload();
              continue;
            }
            await sleep(POLL_MS);
          }
          return { status: 'completed', raw: { ok: true, reloaded: false, attempts } as RawOf<A>, ...(cancelled.length ? { diagnostics: cancelled } : {}) };
        } finally {
          cdp.off?.('Page.frameStoppedLoading', onStopped);
        }
      }

      if (action.kind === 'until') {
        // Poll a read projection until it reports `done: true`. Fields named in
        // `sticky` are OR-ed across every poll, so a verb can prove something
        // never appeared while it watched (one read only proves "not now").
        // A clean timeout is data (`satisfied: false`), not a failure: the verb
        // decides what not settling means.
        //
        // It presses HA's Retry now only when the caller opts in with
        // `reconnect: true` (goto and waitForPath do). By default it watches and
        // never touches the page: the restart verb watches a deliberate
        // disconnect through it, and must see exactly what a person sees.
        const sticky = Array.isArray(payload.sticky) ? payload.sticky.map(String) : [];
        const ever: Record<string, boolean> = Object.fromEntries(sticky.map((key) => [key, false]));
        const deadline = Date.now() + timeoutMs;
        const reconnects: Diagnostic[] = [];
        let last: JsonObject | null = null;
        while (Date.now() < deadline) {
          ctx.signal.throwIfAborted();
          const out = await settledRead(cdp, payload.project ?? '() => ({})');
          if (out) {
            const data = out.data;
            last = data;
            for (const key of sticky) ever[key] = ever[key] || data[key] === true;
            if (data.done === true) return { status: 'completed', raw: { ok: true, satisfied: true, data, ever } as RawOf<A>, ...reconnected(reconnects, label) };
            if (out.lost && payload.reconnect === true && reconnects.length < MAX_RECONNECTS) {
              reconnects.push(await retryConnection(cdp, deadline, ctx.signal, reconnects.length + 1, label));
              continue;
            }
          }
          await sleep(POLL_MS);
        }
        return { status: 'completed', raw: { ok: true, satisfied: false, data: last, ever } as RawOf<A>, ...reconnected(reconnects, label) };
      }

      if (action.kind === 'read') {
        // A read is one look, so it gives HA the step's timeout to reconnect
        // first: the projection then reads the page the person would see.
        let out = await evaluate(cdp, { op: 'read', project: payload.project });
        const reconnects: Diagnostic[] = [];
        const deadline = Date.now() + timeoutMs;
        while (out.lost === true && payload.reconnect !== false && reconnects.length < MAX_RECONNECTS && Date.now() < deadline) {
          reconnects.push(await retryConnection(cdp, deadline, ctx.signal, reconnects.length + 1, label));
          out = await evaluate(cdp, { op: 'read', project: payload.project });
        }
        return { status: 'completed', raw: { ok: true, data: out.data ?? null } as RawOf<A>, ...reconnected(reconnects, label) };
      }

      if (action.kind === 'wait') {
        // The deadline is fixed when the wait starts: reconnecting spends the
        // step's own time, never extends it.
        const deadline = Date.now() + timeoutMs;
        const reconnects: Diagnostic[] = [];
        let last: JsonObject = { status: 'missing' };
        while (Date.now() < deadline) {
          ctx.signal.throwIfAborted();
          last = await evaluate(cdp, { op: 'present', target });
          if (last.status === 'ready') return { status: 'completed', raw: { ok: true } as RawOf<A>, ...reconnected(reconnects, label) };
          if (last.lost === true && payload.reconnect !== false && reconnects.length < MAX_RECONNECTS) {
            reconnects.push(await retryConnection(cdp, deadline, ctx.signal, reconnects.length + 1, label));
            continue;
          }
          await sleep(POLL_MS);
        }
        if (last.lost === true) {
          // Not "missing": the screen under test never got a chance to draw.
          // A distinct code, so a caller probing for absence (`ha-ui.missing`
          // means "not there") cannot read an outage as a pass.
          const message = `wait for ${describe(target)}: Home Assistant still showed "Unable to connect" after ${timeoutMs} ms and ${reconnects.length} press(es) of its Retry now; the session lost its connection to Home Assistant (infrastructure), the screen under test never drew`;
          return {
            status: 'failed',
            raw: { ok: false, reason: 'connection-lost' } as RawOf<A>,
            diagnostics: [{ severity: 'error', code: 'ha-ui.connection-lost', message }, ...reconnects],
            subAction: { label, failureMessage: message },
          };
        }
        const failure = failed(last, 'wait for');
        return reconnects.length === 0 ? failure : { ...failure, diagnostics: [...failure.diagnostics, ...reconnects], subAction: reconnected(reconnects, label).subAction };
      }

      if (action.kind === 'hover') {
        // Only visible and on top: a person can point at a disabled control
        // (to read why it is disabled), but not at one something else covers.
        const spot = await locate(cdp, target, timeoutMs, ctx.signal, { enabled: false });
        if (spot.status !== 'ready') return failed(spot, 'hover over');
        await mouse(cdp, 'mouseMoved', { x: Number(spot.x), y: Number(spot.y) }, false);
        return { status: 'completed', raw: { ok: true } as RawOf<A> };
      }

      if (action.kind === 'drag') {
        // The grabbed control must be one a person could press: enabled, on top.
        const source = await locate(cdp, target, timeoutMs, ctx.signal);
        if (source.status !== 'ready') return failed(source, 'drag');
        const from = { x: Number(source.x), y: Number(source.y) };
        const at = payload.at ?? null;
        if (at !== null && !(at.x >= 0 && at.x <= 1 && at.y >= 0 && at.y <= 1)) throw new Error('drag: `at` is a point inside the destination as fractions of its box, each from 0 to 1');
        let to: Point;
        if (payload.to) {
          // Never scrolled to: that would move the source the press already
          // found. Both ends must be on screen at once, as for a person.
          const end = await locate(cdp, payload.to, timeoutMs, ctx.signal, { at, scroll: false, enabled: false });
          if (end.status !== 'ready') return failed(end, 'drag to', payload.to);
          to = { x: Number(end.x), y: Number(end.y) };
        } else if (payload.by && Number.isFinite(payload.by.dx) && Number.isFinite(payload.by.dy)) {
          to = { x: from.x + payload.by.dx, y: from.y + payload.by.dy };
          const view = (await settledRead(cdp, '() => ({ width: innerWidth, height: innerHeight })'))?.data;
          if (!view || to.x < 0 || to.y < 0 || to.x >= Number(view.width) || to.y >= Number(view.height)) {
            return refused('off-screen', `drag ${describe(target)} by ${payload.by.dx},${payload.by.dy} px: the drop point (${Math.round(to.x)},${Math.round(to.y)}) is off screen`);
          }
        } else {
          throw new Error('drag needs a destination: `to` (a target) or `by` ({ dx, dy } in CSS px)');
        }
        const { nativeDrag } = await dragGesture(cdp, from, to, ctx.signal);
        return { status: 'completed', raw: { ok: true, nativeDrag } as RawOf<A> };
      }

      if (action.kind === 'slide') {
        const value = payload.value;
        if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('slide needs the value to set, in the slider\'s own units');
        const slider = await locate(cdp, target, timeoutMs, ctx.signal, { op: 'slider' });
        if (slider.status !== 'ready') return failed(slider, 'slide');
        const [min, max] = [Number(slider.min), Number(slider.max)];
        if (value < min || value > max) return refused('out-of-range', `slide ${describe(target)} to ${value}: the slider only goes from ${min} to ${max}`);
        const to = sliderPoint(slider, value);
        // Grabbed at the thumb, where the value is now, as a person does. A
        // slider showing no value (a light that is off) is pressed where the
        // value goes instead.
        const from = typeof slider.now === 'number' ? sliderPoint(slider, slider.now) : to;
        if (Math.hypot(to.x - from.x, to.y - from.y) < MIN_SLIDE_PX) {
          await mouse(cdp, 'mouseMoved', to, false);
          await mouse(cdp, 'mousePressed', to, true);
          await mouse(cdp, 'mouseReleased', to, false);
        } else {
          await dragGesture(cdp, from, to, ctx.signal);
        }
        // The value the slider shows once it stops changing: it may snap to
        // its step, or follow Home Assistant's answer.
        const deadline = Date.now() + SLIDER_SETTLE_MS;
        let reading = await evaluate(cdp, { op: 'slider', target });
        while (Date.now() < deadline) {
          await sleep(POLL_MS);
          const next = await evaluate(cdp, { op: 'slider', target });
          if (next.now === reading.now) break;
          reading = next;
        }
        return { status: 'completed', raw: { ok: true, value: typeof reading.now === 'number' ? reading.now : null, min, max } as RawOf<A> };
      }

      if (action.kind === 'wheel') {
        const deltaX = payload.deltaX ?? 0;
        const deltaY = payload.deltaY ?? 0;
        if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY) || (deltaX === 0 && deltaY === 0)) {
          throw new Error('wheel needs a non-zero deltaX or deltaY in CSS px (negative deltaY turns the wheel up)');
        }
        const held = payload.modifiers ?? [];
        for (const name of held) {
          if (!Object.hasOwn(MODIFIER_KEYS, name)) throw new Error(`wheel: unknown modifier "${String(name)}"; use ${Object.keys(MODIFIER_KEYS).join(', ')}`);
        }
        // Scrolling over a disabled control is something a person can do.
        const spot = await locate(cdp, target, timeoutMs, ctx.signal, { enabled: false });
        if (spot.status !== 'ready') return failed(spot, 'wheel over');
        const point = { x: Number(spot.x), y: Number(spot.y) };
        const bits = held.reduce((sum, name) => sum | MODIFIER_KEYS[name].bit, 0);
        const notches = Math.max(1, Math.ceil(Math.max(Math.abs(deltaX), Math.abs(deltaY)) / WHEEL_NOTCH_PX));
        const down: HaModifier[] = [];
        try {
          // Keys go down before the wheel turns and up after, as a hand holds
          // them, so a page watching keydown sees them as well as the flags.
          for (const name of held) {
            const key = MODIFIER_KEYS[name];
            await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: key.key, code: key.code, windowsVirtualKeyCode: key.keyCode, modifiers: bits });
            down.push(name);
          }
          await mouse(cdp, 'mouseMoved', point, false);
          for (let i = 0; i < notches; i += 1) {
            ctx.signal.throwIfAborted();
            await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: point.x, y: point.y, deltaX: deltaX / notches, deltaY: deltaY / notches, modifiers: bits });
            await sleep(WHEEL_GAP_MS);
          }
        } finally {
          for (const name of down.reverse()) {
            const key = MODIFIER_KEYS[name];
            await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: key.key, code: key.code, windowsVirtualKeyCode: key.keyCode, modifiers: 0 }).catch(() => undefined);
          }
        }
        return { status: 'completed', raw: { ok: true, notches } as RawOf<A> };
      }

      if (action.kind === 'viewport') {
        const size = payload.size ?? null;
        if (size !== null) {
          const { width, height } = size;
          const fits = Number.isInteger(width) && Number.isInteger(height) && width >= VIEWPORT_MIN.width && height >= VIEWPORT_MIN.height && width <= VIEWPORT_MAX.width && height <= VIEWPORT_MAX.height;
          if (!fits) {
            throw new Error(`viewport ${String(width)}x${String(height)}: give whole CSS pixels from ${VIEWPORT_MIN.width}x${VIEWPORT_MIN.height} to ${VIEWPORT_MAX.width}x${VIEWPORT_MAX.height}`);
          }
        }
        const measure = async () => (await settledRead(cdp, '() => ({ width: innerWidth, height: innerHeight, scale: devicePixelRatio })'))?.data;
        if (size !== null && openingViewport === null) {
          const opening = await measure();
          if (!opening) throw new Error('viewport: could not read the size the session opened with');
          openingViewport = { width: Number(opening.width), height: Number(opening.height), scale: Number(opening.scale) };
        }
        const want = size ?? openingViewport;
        if (want === null) {
          // Never resized in this session: the opening size is still showing.
          const now = await measure();
          return { status: 'completed', raw: { ok: true, width: now?.width ?? null, height: now?.height ?? null, resized: false } as RawOf<A> };
        }
        await cdp.send('Emulation.setDeviceMetricsOverride', {
          width: want.width,
          height: want.height,
          deviceScaleFactor: openingViewport?.scale ?? 1,
          // A desktop browser at that size: layout and media queries follow
          // the width (HA turns narrow below 870 px); touch is not emulated.
          mobile: false,
          screenWidth: want.width,
          screenHeight: want.height,
        });
        const deadline = Date.now() + timeoutMs;
        let now = await measure();
        while (!(now?.width === want.width && now?.height === want.height) && Date.now() < deadline) {
          ctx.signal.throwIfAborted();
          await sleep(POLL_MS);
          now = await measure();
        }
        if (now?.width !== want.width || now?.height !== want.height) {
          return refused('not-resized', `viewport: asked for ${want.width}x${want.height}, the page still measured ${String(now?.width)}x${String(now?.height)} after ${timeoutMs} ms`);
        }
        return { status: 'completed', raw: { ok: true, width: want.width, height: want.height, resized: true } as RawOf<A> };
      }

      if (action.kind === 'attach') {
        let file: string;
        let path: string;
        let bytes: number | null = null;
        if (payload.download) {
          // A file the page itself handed this browser earlier in the scenario.
          file = String(payload.download.as ?? '');
          if (!FIXTURE_NAME.test(file)) throw new Error(`attach a download needs the file name to upload it as (letters, digits, ".", "_", "-"), not "${file}"`);
          const download = await settledDownload(ctx.signal);
          if (!download) {
            // An empty one is a download that never got its bytes (the page
            // left, or the file was deleted on the server first).
            const empty = readdirSync(DOWNLOAD_DIR).filter((name) => IN_PROGRESS_DOWNLOAD.test(name)).length;
            return refused('no-download', `attach the download as "${file}": no file this session downloaded, with content, appeared in ${DOWNLOAD_DIR} within ${DOWNLOAD_WAIT_MS} ms (${empty} empty); an earlier step must download one and wait for it to finish`);
          }
          mkdirSync(UPLOAD_DIR, { recursive: true });
          path = `${UPLOAD_DIR}/${file}`;
          copyFileSync(download.path, path);
          bytes = download.bytes;
        } else {
          file = String(payload.file ?? '');
          if (!FIXTURE_NAME.test(file)) throw new Error(`attach needs a fixture's file name (letters, digits, ".", "_", "-"), not "${file}"`);
          path = `${FIXTURE_DIR}/${file}`;
          if (!existsSync(path)) throw new Error(`attach: "${file}" is not in this session; put it in tests/bdd/acceptance/fixtures/ (attest.server.ts ships that folder to ${FIXTURE_DIR})`);
        }
        if (typeof cdp.on !== 'function') throw new Error('attach needs a browser session that reports file choosers (CDP events)');
        const choosers: { backendNodeId?: number; mode?: string }[] = [];
        const onChooser = (params: unknown) => choosers.push(params as { backendNodeId?: number; mode?: string });
        cdp.on('Page.fileChooserOpened', onChooser);
        // The chooser the press opens is answered here instead of drawn. Only
        // a press the page honors opens one, and only its own file input is
        // filled, so a disabled or covered upload control still refuses.
        await cdp.send('Page.setInterceptFileChooserDialog', { enabled: true });
        try {
          const spot = await press(cdp, target, timeoutMs, ctx.signal);
          if (spot.status !== 'ready') return failed(spot, 'attach to');
          const deadline = Date.now() + CHOOSER_WAIT_MS;
          while (choosers.length === 0 && Date.now() < deadline) {
            ctx.signal.throwIfAborted();
            await sleep(50);
          }
          const chooser = choosers[0];
          if (!chooser) return refused('no-file-chooser', `attach "${file}": pressed ${describe(target)}, but no file chooser opened within ${CHOOSER_WAIT_MS} ms`);
          if (typeof chooser.backendNodeId !== 'number') return refused('no-file-input', `attach "${file}": a file chooser opened, but the browser named no file input to fill`);
          await cdp.send('DOM.setFileInputFiles', { files: [path], backendNodeId: chooser.backendNodeId });
          return { status: 'completed', raw: { ok: true, file, bytes, multiple: chooser.mode === 'selectMultiple' } as RawOf<A> };
        } finally {
          await cdp.send('Page.setInterceptFileChooserDialog', { enabled: false }).catch(() => undefined);
          cdp.off?.('Page.fileChooserOpened', onChooser);
        }
      }

      if (action.kind === 'key') {
        const name = payload.key;
        if (!name || !Object.hasOwn(NAMED_KEYS, name)) throw new Error(`key: unknown key "${String(name)}"; use ${Object.keys(NAMED_KEYS).join(', ')}`);
        const times = payload.times ?? 1;
        if (!Number.isInteger(times) || times < 1 || times > MAX_KEY_PRESSES) throw new Error(`key: times must be 1-${MAX_KEY_PRESSES}, not ${String(times)}`);
        const held = payload.modifiers ?? [];
        for (const modifier of held) {
          if (!Object.hasOwn(MODIFIER_KEYS, modifier)) throw new Error(`key: unknown modifier "${String(modifier)}"; use ${Object.keys(MODIFIER_KEYS).join(', ')}`);
        }
        // With a target, focus it first, as tabbing to it would: it must be
        // visible and enabled. Without one, the keys go where focus already
        // is (the field just typed into), the way a person keeps typing.
        if (payload.target) {
          const spot = await locate(cdp, target, timeoutMs, ctx.signal);
          if (spot.status !== 'ready') return failed(spot, 'key into');
          // Without selecting: Backspace or an arrow then edits from the caret
          // instead of wiping the whole value or collapsing a selection.
          const focus = await evaluate(cdp, { op: 'focus', target, select: false });
          if (focus.status !== 'ready') return failed(focus, 'key into');
        }
        const key = NAMED_KEYS[name];
        const bits = held.reduce((sum, modifier) => sum | MODIFIER_KEYS[modifier].bit, 0);
        // A held Control or Meta makes a chord (a shortcut), which types nothing.
        const text = key.text && (bits & (MODIFIER_KEYS.Control.bit | MODIFIER_KEYS.Meta.bit)) === 0 ? key.text : undefined;
        const down: HaModifier[] = [];
        try {
          for (const modifier of held) {
            const m = MODIFIER_KEYS[modifier];
            await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: m.key, code: m.code, windowsVirtualKeyCode: m.keyCode, modifiers: bits });
            down.push(modifier);
          }
          for (let i = 0; i < times; i += 1) {
            ctx.signal.throwIfAborted();
            await cdp.send('Input.dispatchKeyEvent', {
              type: text ? 'keyDown' : 'rawKeyDown',
              key: key.key,
              code: key.code,
              windowsVirtualKeyCode: key.keyCode,
              modifiers: bits,
              ...(text ? { text, unmodifiedText: text } : {}),
            });
            await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: key.key, code: key.code, windowsVirtualKeyCode: key.keyCode, modifiers: bits });
          }
        } finally {
          for (const modifier of down.reverse()) {
            const m = MODIFIER_KEYS[modifier];
            await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: m.key, code: m.code, windowsVirtualKeyCode: m.keyCode, modifiers: 0 }).catch(() => undefined);
          }
        }
        return { status: 'completed', raw: { ok: true, key: name, times, modifiers: held } as RawOf<A> };
      }

      const spot = await press(cdp, target, timeoutMs, ctx.signal);
      if (spot.status !== 'ready') return failed(spot, action.kind);
      if (action.kind === 'press') return { status: 'completed', raw: { ok: true } as RawOf<A> };

      const focus = await evaluate(cdp, { op: 'focus', target });
      if (focus.status !== 'ready') return failed(focus, action.kind);
      let text = payload.text ?? '';
      if (payload.fromEnv !== undefined) {
        const value = TYPEABLE_ENV.has(payload.fromEnv) ? env[payload.fromEnv] : undefined;
        if (!value) throw new Error(`${payload.fromEnv} is not an available credential: run scripts/ha.sh up before attest exec`);
        text = value;
      }

      if (action.kind === 'type') {
        // insertText fires trusted beforeinput/input events, which is what
        // Lit-based fields listen to; the value is replaced, not appended,
        // because focus() selected the field's current contents.
        await cdp.send('Input.insertText', { text });
        const check = await evaluate(cdp, { op: 'verify', target, text });
        if (check.matches !== true) return failed({ status: 'value-mismatch', seen: 1, count: 1 }, 'type');
        return { status: 'completed', raw: { ok: true } as RawOf<A> };
      }

      // paste: select everything first with the real shortcut (Linux guest,
      // so Ctrl), so the pasted text replaces the editor's starter content.
      for (const type of ['rawKeyDown', 'keyUp'] as const) {
        await cdp.send('Input.dispatchKeyEvent', {
          type,
          modifiers: 2,
          key: 'a',
          code: 'KeyA',
          windowsVirtualKeyCode: 65,
          commands: type === 'rawKeyDown' ? ['selectAll'] : [],
        });
      }
      const pasted = await evaluate(cdp, { op: 'paste', target, text });
      if (pasted.handled !== true) return failed({ status: 'paste-ignored', seen: 1, count: 1 }, 'paste');
      return { status: 'completed', raw: { ok: true } as RawOf<A> };
    },
  };
};
