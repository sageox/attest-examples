// Ada's desk: her hands (keys, text, clicks), her eyes (waits, screenshots)
// and reads of the desktop's own state, shared by the day-to-day drivers,
// plus the one check that is about the whole desktop.
//
// The sibling drivers import these helpers from here. A session's bundle
// carries registered driver files only, so shared code has to live in a file
// that is itself a driver; a plain helper module would not reach the session.
//
// Type-only imports: a driver is bundled into the session, which never imports
// the framework or the executor's host module. Actions are typed literals.
import type { CliRunAction, Diagnostic, VerbContext } from "@sageox/attest";
import type {
  HyprlandAction,
  HyprlandScreenshotAction,
  HyprlandState,
  HyprlandStateAction,
  HyprlandWindowSelector,
} from "@sageox/attest/executors/hyprland";

function failure(outcome: { status: string; diagnostics?: Diagnostic[] }): string {
  return (outcome.diagnostics ?? []).map((d) => d.message).join("; ") || outcome.status;
}

/** Dispatches a desktop action and fails the step, saying what Ada was doing, unless it completed. */
export async function act(ctx: VerbContext, action: HyprlandAction, doing: string): Promise<void> {
  const outcome = await ctx.dispatch(action);
  if (outcome.status !== "completed") throw new Error(`${doing}: ${failure(outcome)}`);
}

export const press = (ctx: VerbContext, keys: string) =>
  act(ctx, { executor: "hyprland", kind: "press", payload: { keys } }, `press ${keys}`);

/**
 * Presses whichever chord Omarchy gives the bind with this description, so a
 * step survives Omarchy moving the chord between releases.
 */
export const pressBind = (ctx: VerbContext, description: string) =>
  act(
    ctx,
    { executor: "hyprland", kind: "press", payload: { bind: { description } } },
    `press the "${description}" keybinding`,
  );

export const type = (ctx: VerbContext, text: string) =>
  act(
    ctx,
    { executor: "hyprland", kind: "type", payload: { text } },
    `type ${JSON.stringify(text)}`,
  );

export const clickWindow = (ctx: VerbContext, window: HyprlandWindowSelector) =>
  act(
    ctx,
    { executor: "hyprland", kind: "click", payload: { window } },
    `click the ${window.class ?? window.title} window`,
  );

export const layer = (ctx: VerbContext, namespace: string, gone?: true) =>
  act(
    ctx,
    {
      executor: "hyprland",
      kind: "waitFor",
      payload: { layer: gone ? { namespace, gone } : { namespace } },
    },
    `wait for the ${namespace} layer${gone ? " to close" : ""}`,
  );

export const windowShown = (ctx: VerbContext, window: HyprlandWindowSelector) =>
  act(
    ctx,
    { executor: "hyprland", kind: "waitFor", payload: { window } },
    `wait for the ${window.title ?? window.class} window`,
  );

// Menus and windows animate in and take the keyboard once shown, so keys
// typed while one is still sliding in can be lost. A screen that holds still
// is the visible "ready", without a fixed sleep. 300 ms outlasts Omarchy's
// open animations and is far short of the bar clock's minute tick.
export const settle = (ctx: VerbContext, ms = 300) =>
  act(
    ctx,
    { executor: "hyprland", kind: "waitFor", payload: { stable: { ms } } },
    "wait for the screen to settle",
  );

export async function screenshot(
  ctx: VerbContext,
  label: string,
  screen: string,
): Promise<boolean> {
  const action: HyprlandScreenshotAction = {
    executor: "hyprland",
    kind: "screenshot",
    payload: { label, screen },
  };
  const outcome = await ctx.dispatch(action);
  return outcome.status === "completed" && outcome.raw.captured;
}

/** Hyprland's windows, layers and monitors, with a picture of the screen as read. */
export async function desktopState(ctx: VerbContext): Promise<HyprlandState> {
  const action: HyprlandStateAction = { executor: "hyprland", kind: "state", payload: {} };
  const outcome = await ctx.dispatch(action);
  if (outcome.status !== "completed") throw new Error(`read Hyprland's state: ${failure(outcome)}`);
  return outcome.raw;
}

/**
 * Runs a command in Ada's desktop and returns what it printed. The driver
 * runs on the host, not in the desktop: the session's backend names the way
 * into its VM in ATTEST_HYPRLAND_TOOL_WRAPPER (the hyprland executor's own
 * route), and that variable exists only in the `cli` child's environment,
 * never in this code's, hence the `sh` in between. The hyprland `exec` action
 * cannot do this: it starts a program and returns nothing it printed.
 */
export async function inDesktop(ctx: VerbContext, argv: string[], tag: string): Promise<string> {
  const action: CliRunAction = {
    executor: "cli",
    kind: "run",
    payload: {
      command: "sh",
      // "$@" hands the argv on word for word; nothing here is re-parsed.
      args: ["-c", 'exec "$ATTEST_HYPRLAND_TOOL_WRAPPER" "$@"', "in-desktop", ...argv],
      cwd: null,
      stdin: null,
      timeoutMs: 5000,
      tag,
    },
  };
  const outcome = await ctx.dispatch(action);
  if (outcome.status !== "completed" || outcome.raw.exitCode !== 0)
    throw new Error(`${argv.join(" ")} failed: ${outcome.raw.stderr.trim() || failure(outcome)}`);
  return outcome.raw.stdout.trim();
}

/** A window as `hyprctl -j clients` lists it, with what the executor's state leaves out. */
export interface Win {
  address: string;
  class: string;
  title: string;
  workspace: string;
  at: [number, number];
  size: [number, number];
  floating: boolean;
  /** Hyprland's own flag: 0 is not full screen. */
  fullscreen: number;
}

type Json = Record<string, unknown>;
const record = (value: unknown): Json | null =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : null;
const pair = (value: unknown): [number, number] =>
  Array.isArray(value) ? [Number(value[0]) || 0, Number(value[1]) || 0] : [0, 0];

export function parseWindows(json: string): Win[] {
  const clients: unknown = JSON.parse(json);
  if (!Array.isArray(clients)) return [];
  return clients.flatMap((entry) => {
    const client = record(entry);
    // An unmapped client is one Hyprland tracks but does not show.
    if (client === null || typeof client.address !== "string" || client.mapped === false) return [];
    return [
      {
        address: client.address,
        class: String(client.class ?? ""),
        title: String(client.title ?? ""),
        workspace: String(record(client.workspace)?.name ?? ""),
        at: pair(client.at),
        size: pair(client.size),
        floating: client.floating === true,
        fullscreen: Number(client.fullscreen) || 0,
      },
    ];
  });
}

/**
 * The open windows, read without a screenshot: the executor's `state` action
 * keeps a picture every time, which a poll would repeat many times over.
 */
export const windows = async (ctx: VerbContext): Promise<Win[]> =>
  parseWindows(await inDesktop(ctx, ["hyprctl", "-j", "clients"], "windows"));

export async function focusedWindow(ctx: VerbContext): Promise<Win | null> {
  return parseWindows(`[${await inDesktop(ctx, ["hyprctl", "-j", "activewindow"], "focused")}]`)[0] ?? null;
}

// How long a key press may take to show in the desktop's state: starting a
// program is the slowest thing a press does here (an app takes about a
// second on a loaded VM). A press that never lands still fails within seconds.
const SHOWS_WITHIN_MS = 10_000;

/**
 * Reads until `done` or the deadline, and returns the last value either way:
 * the caller reports what it saw, and the step's assertion gives the verdict.
 */
export async function readUntil<T>(
  read: () => Promise<T>,
  done: (value: T) => boolean,
  withinMs = SHOWS_WITHIN_MS,
): Promise<T> {
  const deadline = Date.now() + withinMs;
  for (;;) {
    const value = await read();
    if (done(value) || Date.now() >= deadline) return value;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

export const verbsMeta = {
  noneLeft: { title: "Check that no window is left" },
};

export const verbs = {
  /** A window closes a moment after it is asked to, so this reads until none is left or the deadline passes. */
  async noneLeft(ctx: VerbContext) {
    const left = await readUntil(
      () => windows(ctx),
      (open) => open.length === 0,
    );
    const state = await desktopState(ctx);
    const captured = await screenshot(ctx, "Ada's desktop with no window", "desktop");
    return {
      windows: left.length,
      menuOpen: state.layers.some((l) => l.namespace === "omarchy-menu"),
      captured,
    };
  },
};
