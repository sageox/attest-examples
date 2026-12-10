// Type-only imports: a driver is bundled into the session, which never imports
// the framework or the executor's host module. Actions are typed literals.
import type { CliRunAction, Diagnostic, VerbContext } from "@sageox/attest";
import type {
  HyprlandAction,
  HyprlandScreenshotAction,
  HyprlandState,
  HyprlandStateAction,
} from "@sageox/attest/executors/hyprland";

function failure(outcome: { status: string; diagnostics?: Diagnostic[] }): string {
  return (outcome.diagnostics ?? []).map((d) => d.message).join("; ") || outcome.status;
}

/** Dispatches a desktop action and fails the step, saying what Ada was doing, unless it completed. */
async function act(ctx: VerbContext, action: HyprlandAction, doing: string): Promise<void> {
  const outcome = await ctx.dispatch(action);
  if (outcome.status !== "completed") throw new Error(`${doing}: ${failure(outcome)}`);
}

const press = (ctx: VerbContext, keys: string) =>
  act(ctx, { executor: "hyprland", kind: "press", payload: { keys } }, `press ${keys}`);

const type = (ctx: VerbContext, text: string) =>
  act(
    ctx,
    { executor: "hyprland", kind: "type", payload: { text } },
    `type ${JSON.stringify(text)}`,
  );

const layer = (ctx: VerbContext, namespace: string, gone?: true) =>
  act(
    ctx,
    {
      executor: "hyprland",
      kind: "waitFor",
      payload: { layer: gone ? { namespace, gone } : { namespace } },
    },
    `wait for the ${namespace} layer${gone ? " to close" : ""}`,
  );

// The menu and the picker animate in and take the keyboard once shown, so
// keys typed while one is still sliding in can be lost. A screen that holds
// still is the visible "ready", without a fixed sleep. 300 ms outlasts their
// open animations and is far short of the bar clock's minute tick.
const settle = (ctx: VerbContext, ms = 300) =>
  act(
    ctx,
    { executor: "hyprland", kind: "waitFor", payload: { stable: { ms } } },
    "wait for the screen to settle",
  );

async function screenshot(ctx: VerbContext, label: string, screen: string): Promise<boolean> {
  const action: HyprlandScreenshotAction = {
    executor: "hyprland",
    kind: "screenshot",
    payload: { label, screen },
  };
  const outcome = await ctx.dispatch(action);
  return outcome.status === "completed" && outcome.raw.captured;
}

async function desktopState(ctx: VerbContext): Promise<HyprlandState> {
  const action: HyprlandStateAction = { executor: "hyprland", kind: "state", payload: {} };
  const outcome = await ctx.dispatch(action);
  if (outcome.status !== "completed") throw new Error(`read Hyprland's state: ${failure(outcome)}`);
  return outcome.raw;
}

/**
 * Runs one of Omarchy's own commands in Ada's desktop and returns what it
 * printed. The driver runs on the host, not in the desktop: the session's
 * backend names the way into its VM in ATTEST_HYPRLAND_TOOL_WRAPPER (the
 * hyprland executor's own route), and that variable exists only in the `cli`
 * child's environment, never in this code's, hence the `sh` in between. The
 * hyprland `exec` action cannot do this: it starts a program and returns
 * nothing it printed.
 */
async function inDesktop(ctx: VerbContext, argv: string[], tag: string): Promise<string> {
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

/**
 * The name under the picker's carousel: what Ada reads to know which theme
 * Enter applies. Read over the shell's own IPC (`omarchy-shell shell call
 * <plugin> <function>` calls a function of the loaded plugin), so the step
 * knows the selection instead of assuming where arrow presses land. It only
 * observes: every change still comes from a key press.
 */
const pickerLabel = (ctx: VerbContext) =>
  inDesktop(
    ctx,
    ["omarchy-shell", "shell", "call", "omarchy.image-picker", "currentLabel", ""],
    "picker-label",
  );

// How long a key press may take to show: the key and the IPC read reach the
// shell over different sockets, so a read can overtake the key. Generous for
// a loaded VM; a key that never lands still fails within seconds.
const SETTLE_DEADLINE_MS = 3000;

async function readUntil(
  read: () => Promise<string>,
  done: (value: string) => boolean,
): Promise<string> {
  const deadline = Date.now() + SETTLE_DEADLINE_MS;
  for (;;) {
    const value = await read();
    if (done(value) || Date.now() >= deadline) return value;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

export const verbsMeta = {
  pickFromMenu: { title: "Pick a theme from the Omarchy menu" },
  current: { title: "Check the desktop's theme" },
};

export const verbs = {
  /**
   * Omarchy menu > Appearance > Theme, then the theme by name. Each menu
   * level is reached by typing its label into the menu's search, which ranks
   * an exact label in the open menu first, so the path holds when rows are
   * added or reordered. The picker filters by substring ("Catppuccin" keeps
   * "Catppuccin Latte" too) and no typed text isolates a name that prefixes
   * another, so after filtering the step presses Right and reads the selected
   * name back each time, stopping on an exact match or when the selection
   * wraps around.
   */
  async pickFromMenu(ctx: VerbContext, body: { theme: string }) {
    const wanted = body.theme;
    const kept = (label: string) => label.toLowerCase().includes(wanted.toLowerCase());

    await act(
      ctx,
      { executor: "hyprland", kind: "press", payload: { bind: { description: "Omarchy menu" } } },
      "open the Omarchy menu",
    );
    await layer(ctx, "omarchy-menu");
    await settle(ctx);
    await screenshot(ctx, "The Omarchy menu", "omarchy-menu");

    await type(ctx, "Appearance");
    await press(ctx, "Enter");
    await settle(ctx);
    await screenshot(ctx, "The Appearance menu", "omarchy-menu-appearance");

    await type(ctx, "Theme");
    await press(ctx, "Enter");
    await layer(ctx, "omarchy-image-selector");
    await layer(ctx, "omarchy-menu", true);
    await settle(ctx);
    await screenshot(ctx, "The theme picker", "omarchy-theme-picker");

    await type(ctx, wanted);
    // Every theme the filter keeps shows the typed text in its label.
    let label = await readUntil(() => pickerLabel(ctx), kept);
    await screenshot(ctx, `The theme picker filtered to "${wanted}"`, "omarchy-theme-picker");
    const offered = [label];
    while (label !== wanted && kept(label)) {
      const before = label;
      await press(ctx, "Right");
      label = await readUntil(
        () => pickerLabel(ctx),
        (next) => next !== before,
      );
      // Unchanged: the only match. Back at the first: every match was seen.
      if (label === before || label === offered[0]) break;
      offered.push(label);
    }

    if (label !== wanted) {
      // Ada gives up: Escape clears the filter, a second Escape closes the picker.
      await press(ctx, "Escape");
      await press(ctx, "Escape");
      await layer(ctx, "omarchy-image-selector", true);
      return { selected: null, offered };
    }
    await screenshot(ctx, `"${wanted}" selected in the theme picker`, "omarchy-theme-picker");
    await press(ctx, "Enter");
    await layer(ctx, "omarchy-image-selector", true);
    // The new theme restyles the bar, background and borders; wait it out so
    // the picture after this step shows the result, not the transition.
    await settle(ctx, 1000);
    return { selected: label, offered };
  },

  /**
   * The verdict comes from Omarchy's own state, never from pixels. A theme
   * finishes applying in the background after the picker closes, so this
   * reads until the wanted theme shows or a short deadline passes, and
   * reports what it saw last.
   */
  async current(ctx: VerbContext, body: { theme: string }) {
    const current = await readUntil(
      () => inDesktop(ctx, ["omarchy-theme-current"], "theme-current"),
      (name) => name === body.theme,
    );
    const state = await desktopState(ctx);
    const layers = state.layers.map((l) => l.namespace);
    const captured = await screenshot(ctx, `Ada's desktop in ${current}`, "desktop");
    return {
      current,
      menuOpen: layers.includes("omarchy-menu"),
      pickerOpen: layers.includes("omarchy-image-selector"),
      windows: state.clients.length,
      captured,
    };
  },
};
