// The driver of the scenarios under features/bugs/: windows and terminals, the
// clipboard manager, and the pickers under Setup > Region. Every change comes
// from a key press; every verdict comes from the desktop's own state, read in
// the VM (Hyprland's windows, the clipboard, the open menu). Screenshots are
// evidence for a human. One file, helpers included: every file in the
// driver directory must be a driver, and a file outside it does not reach
// the session, so there is nowhere to keep a module the drivers share.
//
// Type-only imports: a driver is bundled into the session, which never imports
// the framework or the executor's host module. Actions are typed literals.
import type { CliRunAction, Diagnostic, VerbContext } from "@sageox/attest";
import type { HyprlandAction, HyprlandScreenshotAction } from "@sageox/attest/executors/hyprland";

// --- The keyboard, the screen and reads of the desktop ---------------------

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

/** Presses whichever chord Omarchy binds to this description, so a step survives a chord change. */
const pressBind = (ctx: VerbContext, description: string) =>
  act(
    ctx,
    { executor: "hyprland", kind: "press", payload: { bind: { description } } },
    `press the "${description}" key`,
  );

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

// Menus and windows animate in, and keys typed meanwhile can be lost. A screen
// that holds still is the visible "ready", without a fixed sleep. 300 ms
// outlasts the animations and is far short of the bar clock's minute tick.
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

interface Ran {
  exitCode: number;
  stdout: string;
  stderr: string;
}

/**
 * Runs a command in Ada's desktop and returns what it printed and how it
 * exited. The driver runs on the host: the session's backend names the way
 * into its VM in ATTEST_HYPRLAND_TOOL_WRAPPER, which exists only in the `cli`
 * child's environment, hence the `sh` in between. A non-zero exit is data
 * here (a clipboard with no text makes `wl-paste` exit 1), so only a command
 * that could not run at all fails the step.
 */
async function inDesktop(ctx: VerbContext, argv: string[], tag: string): Promise<Ran> {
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
  if (outcome.status !== "completed") throw new Error(`${argv.join(" ")}: ${failure(outcome)}`);
  return outcome.raw;
}

/** As inDesktop, for a command that must succeed: returns its trimmed output. */
async function read(ctx: VerbContext, argv: string[], tag: string): Promise<string> {
  const ran = await inDesktop(ctx, argv, tag);
  if (ran.exitCode !== 0) throw new Error(`${argv.join(" ")} failed: ${ran.stderr.trim()}`);
  return ran.stdout.trim();
}

// How long a key press may take to show in the desktop's state: Omarchy's
// binds start a script that talks to Hyprland, and a read can overtake it.
// Generous for a loaded VM; a press that never lands still fails in seconds.
const SETTLE_DEADLINE_MS = 3000;

/** Reads until `done` accepts the value or the deadline passes; returns what it saw last. */
async function readUntil<T>(
  readOnce: () => Promise<T>,
  done: (value: T) => boolean,
  deadlineMs = SETTLE_DEADLINE_MS,
): Promise<T> {
  const deadline = Date.now() + deadlineMs;
  for (;;) {
    const value = await readOnce();
    if (done(value) || Date.now() >= deadline) return value;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

// --- Windows and terminals ---------------------------------------------------

/** The fields of `hyprctl -j clients` these scenarios judge by. */
interface Client {
  class: string;
  title: string;
  workspace: { name: string };
  size: [number, number];
  floating: boolean;
  pinned: boolean;
  /** 0 none, 1 maximized, 2 full screen. */
  fullscreen: number;
  /** 0 is the window focused last. */
  focusHistoryID: number;
}

// Omarchy's terminal on 4.6.0; its window class is how a terminal is told
// from any other window.
const TERMINAL_CLASS = "foot";
// Where "Minimize window to the dock" puts a window.
const DOCK_WORKSPACE = "special:minimized";

async function clients(ctx: VerbContext): Promise<Client[]> {
  return JSON.parse(await read(ctx, ["hyprctl", "-j", "clients"], "hyprland-clients")) as Client[];
}

const terminals = async (ctx: VerbContext) =>
  (await clients(ctx)).filter((client) => client.class === TERMINAL_CLASS);

/**
 * One window in the words a person would use. "pinned pop-out" and "in the
 * dock" are the two states the scenarios expect; anything else is spelled out
 * so a failed check says what Omarchy did instead.
 */
function describe(client: Client): string {
  if (client.workspace.name === DOCK_WORKSPACE) return "in the dock";
  const placed = client.floating
    ? client.pinned
      ? "pinned pop-out"
      : "floating, not pinned"
    : client.pinned
      ? "tiled, pinned"
      : "tiled";
  if (client.fullscreen === 2) return `full screen, ${placed}`;
  if (client.fullscreen === 1) return `maximized, ${placed}`;
  return placed;
}

/** The scenario's one window, read until it is as `wanted` or a short deadline passes. */
async function theWindow(ctx: VerbContext, wanted: string): Promise<Client> {
  const seen = await readUntil(
    () => clients(ctx),
    (all) => all.length === 1 && all[0] !== undefined && describe(all[0]) === wanted,
  );
  const [only] = seen;
  if (seen.length !== 1 || only === undefined)
    throw new Error(`expected one window on the desktop, found ${seen.length}`);
  return only;
}

// --- The clipboard manager ---------------------------------------------------

// The type an application gives text it copies.
const TEXT_TYPE = "text/plain;charset=utf-8";

/** `text` as one single-quoted word of a POSIX shell command. */
const quoted = (text: string) => `'${text.replace(/'/g, "'\\''")}'`;

/** The clipboard's text, or null when it offers no text at all (`wl-paste` then exits 1). */
async function clipboardText(ctx: VerbContext): Promise<string | null> {
  const pasted = await inDesktop(ctx, ["wl-paste", "--no-newline", "--type", "text"], "clipboard");
  return pasted.exitCode === 0 ? pasted.stdout : null;
}

// --- The pickers under Setup > Region ----------------------------------------

/**
 * Whether the open menu has a row at this position (0 is the first). Asked of
 * the menu plugin over the shell's IPC (`omarchy-shell shell call <plugin>
 * <function>` calls a function of the loaded plugin). It only observes.
 */
async function hasRow(ctx: VerbContext, index: number): Promise<boolean> {
  const answer = await read(
    ctx,
    ["omarchy-shell", "shell", "call", "omarchy.menu", "rowSelectable", String(index)],
    "menu-row",
  );
  return answer === "true";
}

// The Region menu itself has four rows; the Language and Formats pickers list
// dozens. A sixth row therefore means a picker is open, not the Region menu.
const PICKER_ROW = 5;

export const verbsMeta = {
  openTerminal: { title: "Open a terminal" },
  enterFolder: { title: "Go to a folder in the terminal" },
  openAnotherTerminal: { title: "Press the Terminal key again" },
  fullScreen: { title: "Make the window full screen" },
  popOut: { title: "Pop the window out" },
  minimize: { title: "Minimize the window to the dock" },
  window: { title: "Check where the window is" },
  secondTerminal: { title: "Check for a second terminal" },
  copy: { title: "Copy a text" },
  pasteLatest: { title: "Paste the latest entry from the clipboard manager" },
  holds: { title: "Check what the clipboard offers" },
  search: { title: "Search a Region picker" },
  match: { title: "Check that the picker lists a match" },
};

export const verbs = {
  async openTerminal(ctx: VerbContext) {
    await pressBind(ctx, "Terminal");
    await act(
      ctx,
      { executor: "hyprland", kind: "waitFor", payload: { window: { class: TERMINAL_CLASS } } },
      "wait for the terminal window",
    );
    await settle(ctx);
    await screenshot(ctx, "A terminal, tiled", "terminal");
    const open = await clients(ctx);
    return { windows: open.length, window: open[0] ? describe(open[0]) : null };
  },

  /** Makes the folder and goes there; the terminal's title names the folder once the shell is in it. */
  async enterFolder(ctx: VerbContext, body: { folder: string }) {
    await type(ctx, `mkdir -p ${body.folder} && cd ${body.folder}`);
    await press(ctx, "Enter");
    const open = await readUntil(
      () => terminals(ctx),
      (all) => all.some((terminal) => terminal.title.endsWith(body.folder)),
    );
    await settle(ctx);
    await screenshot(ctx, `The terminal in ${body.folder}`, "terminal-in-folder");
    return { inFolder: open.some((terminal) => terminal.title.endsWith(body.folder)) };
  },

  /** Omarchy's Terminal key opens the new terminal in the focused terminal's folder. */
  async openAnotherTerminal(ctx: VerbContext) {
    await pressBind(ctx, "Terminal");
    // No window to wait for: whether one opens is the question. A second of
    // still screen is past a terminal's start (well under a second here).
    await settle(ctx, 1000);
    await screenshot(ctx, "After pressing the Terminal key again", "terminal-second");
    return { pressed: true };
  },

  async fullScreen(ctx: VerbContext) {
    await pressBind(ctx, "Full screen");
    const window = await theWindow(ctx, "full screen, tiled");
    await settle(ctx);
    await screenshot(ctx, "The window, full screen", "window-full-screen");
    return { window: describe(window) };
  },

  async popOut(ctx: VerbContext) {
    await pressBind(ctx, "Pop window out (float & pin)");
    await settle(ctx, 500);
    await screenshot(ctx, 'After "Pop window out"', "window-pop-out");
    // What the key did, for a scenario that needs the pop-out to have worked
    // before its next step means anything.
    const open = await clients(ctx);
    return { pressed: true, window: open[0] ? describe(open[0]) : null };
  },

  async minimize(ctx: VerbContext) {
    await pressBind(ctx, "Minimize window to the dock");
    await settle(ctx, 500);
    await screenshot(ctx, 'After "Minimize window to the dock"', "window-minimize");
    return { pressed: true };
  },

  /**
   * Where the scenario's one window is, in words ("in the dock", "pinned
   * pop-out", "full screen, floating, not pinned"). Omarchy's binds act
   * through a script, so this reads until the window is as expected or a
   * short deadline passes, and reports what it saw last.
   */
  async window(ctx: VerbContext, body: { expected: string }) {
    const window = await theWindow(ctx, body.expected);
    const [screen] = JSON.parse(await read(ctx, ["hyprctl", "-j", "monitors"], "monitors")) as {
      width: number;
      height: number;
    }[];
    if (screen === undefined) throw new Error("Hyprland reports no monitor");
    const captured = await screenshot(ctx, `The window: ${describe(window)}`, "window-verdict");
    return {
      window: describe(window),
      // "in the dock", or the workspace the window is still on and how.
      place:
        describe(window) === "in the dock"
          ? "in the dock"
          : `on workspace ${window.workspace.name}, ${describe(window)}`,
      size: `${window.size[0]}x${window.size[1]}`,
      smallerThanScreen: window.size[0] < screen.width && window.size[1] < screen.height,
      captured,
    };
  },

  /**
   * How many terminals are open, and whether the newest is in the folder. A
   * new terminal takes a moment to appear and to title itself, so this reads
   * until both hold or a short deadline passes.
   */
  async secondTerminal(ctx: VerbContext, body: { folder: string }) {
    const inFolder = (terminal: Client | undefined) =>
      terminal !== undefined && terminal.title.endsWith(body.folder);
    // The new terminal takes the focus, so it is the one focused last.
    const newest = (all: Client[]) => all.find((terminal) => terminal.focusHistoryID === 0);
    const open = await readUntil(
      () => terminals(ctx),
      (all) => all.length === 2 && inFolder(newest(all)),
    );
    const captured = await screenshot(ctx, `${open.length} terminal(s) open`, "terminals-verdict");
    return {
      terminals: open.length,
      newestInFolder: open.length === 2 && inFolder(newest(open)),
      captured,
    };
  },

  /**
   * Puts the text on the clipboard as text, the way an application's Copy
   * does. Hyprland starts `wl-copy` (it stays behind to serve the clipboard,
   * so it cannot be run and waited for), then the clipboard is read back
   * until it holds the text.
   */
  async copy(ctx: VerbContext, body: { text: string }) {
    await act(
      ctx,
      {
        executor: "hyprland",
        kind: "exec",
        payload: {
          // Hyprland hands the line to a shell, so the pipe is the shell's.
          command: `printf %s ${quoted(body.text)} | wl-copy --type ${quoted(TEXT_TYPE)}`,
        },
      },
      "copy the text",
    );
    const held = await readUntil(
      () => clipboardText(ctx),
      (text) => text === body.text,
    );
    return { copied: held === body.text };
  },

  /**
   * Opens the clipboard manager and presses Enter on its first entry, which
   * Omarchy pastes into the focused window. The manager lists the newest copy
   * first; which text that is comes from Omarchy's own history, not from
   * assuming it.
   */
  async pasteLatest(ctx: VerbContext) {
    // `jq -j` prints the text as it is, leading spaces and all.
    const latest = async () =>
      (
        await inDesktop(
          ctx,
          ["jq", "-j", ".[0].text", ".local/state/omarchy/clipboard-history.json"],
          "clipboard-history",
        )
      ).stdout;
    await pressBind(ctx, "Clipboard manager");
    await layer(ctx, "omarchy-clipboard");
    await settle(ctx);
    const picked = await latest();
    await screenshot(ctx, "The clipboard manager", "clipboard-manager");
    await press(ctx, "Enter");
    await layer(ctx, "omarchy-clipboard", true);
    // Omarchy copies the entry, waits a moment and presses the paste keys.
    await settle(ctx, 1000);
    await screenshot(ctx, "After pasting the entry into the terminal", "clipboard-pasted");
    return { picked };
  },

  /**
   * What the clipboard offers now: its text when it offers text, and the
   * types it names either way. Reads until the text is the expected one or a
   * short deadline passes, and reports what it saw last.
   */
  async holds(ctx: VerbContext, body: { text: string }) {
    const text = await readUntil(
      () => clipboardText(ctx),
      (seen) => seen === body.text,
    );
    const types = (await read(ctx, ["wl-paste", "--list-types"], "clipboard-types")).split("\n");
    const captured = await screenshot(ctx, "The terminal after the paste", "clipboard-verdict");
    return {
      offers: text === null ? `no text, only ${types.join(", ")}` : "text",
      text,
      captured,
    };
  },

  /**
   * Omarchy menu > Setup > Region > the picker, then the text into its
   * search. Each menu level is reached by typing its label, which ranks an
   * exact label in the open menu first. The picker stays open for the check.
   */
  async search(ctx: VerbContext, body: { picker: string; text: string }) {
    await pressBind(ctx, "Omarchy menu");
    await layer(ctx, "omarchy-menu");
    await settle(ctx);
    for (const label of ["Setup", "Region", body.picker]) {
      await type(ctx, label);
      await press(ctx, "Enter");
      await settle(ctx);
    }
    // The Formats picker is drawn by a command the menu starts, so it shows a
    // moment after the Region menu closes.
    const opened = await readUntil(
      () => hasRow(ctx, PICKER_ROW),
      (shown) => shown,
    );
    await settle(ctx);
    await screenshot(ctx, `The ${body.picker} picker`, "region-picker");
    if (!opened) return { opened, searched: false };
    await type(ctx, body.text);
    // A read can overtake the typed text, and a list not yet narrowed would
    // pass for a match. A search worth making leaves fewer than six entries,
    // so the sixth row going away is the search having been applied.
    const narrowed = !(await readUntil(
      () => hasRow(ctx, PICKER_ROW),
      (shown) => !shown,
    ));
    await settle(ctx);
    return { opened, searched: narrowed };
  },

  /** Whether the picker lists anything for the search. The screenshot shows what. */
  async match(ctx: VerbContext) {
    const listed = await hasRow(ctx, 0);
    const captured = await screenshot(ctx, "The picker after the search", "region-picker-search");
    return { picker: listed ? "lists a match" : "lists no match", captured };
  },
};
