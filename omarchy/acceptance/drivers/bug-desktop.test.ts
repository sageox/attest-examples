// The bug driver's own judgments against a scripted desktop: how it words a
// window's state, what it reports when the clipboard offers no text, and that
// it never takes a picker's unfiltered list for a search result. Omarchy,
// Hyprland and the keyboard are out of scope (the VM run covers them). Fake
// timers: the driver's read-back deadline must not cost real time.
//
// Kept beside the driver directory, not in it: every file in desktop/ must be
// a driver.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VerbContext } from "@sageox/attest";
import { verbs } from "./desktop/bug-desktop.js";

type Action = { executor: string; kind: string; payload: Record<string, unknown> };
type Ran = { exitCode: number; stdout: string; stderr: string };

interface Window {
  class: string;
  title: string;
  workspace: { name: string };
  size: [number, number];
  floating: boolean;
  pinned: boolean;
  fullscreen: number;
  focusHistoryID: number;
}

const terminal = (over: Partial<Window> = {}): Window => ({
  class: "foot",
  title: "ada@desk:~",
  workspace: { name: "1" },
  size: [1896, 1030],
  floating: false,
  pinned: false,
  fullscreen: 0,
  focusHistoryID: 0,
  ...over,
});

/**
 * A desktop that answers the commands the driver runs in the VM
 * (`sh -c <script> in-desktop <argv...>`) from `answer`, and records every
 * key, typed text and started program in `done`.
 */
function scriptedDesktop(answer: (argv: string[]) => Ran | string) {
  const done: string[] = [];
  const ctx = {
    async dispatch(action: Action) {
      const p = action.payload;
      if (action.kind === "run") {
        const said = answer((p.args as string[]).slice(3));
        const raw = typeof said === "string" ? { exitCode: 0, stdout: said, stderr: "" } : said;
        return { status: "completed", raw };
      }
      if (action.kind === "type") done.push(`type ${String(p.text)}`);
      if (action.kind === "exec") done.push(`exec ${String(p.command)}`);
      if (action.kind === "press")
        done.push(`press ${String(p.keys ?? (p.bind as { description: string }).description)}`);
      return { status: "completed", raw: { captured: true } };
    },
  } as unknown as VerbContext;
  return { ctx, done };
}

/** A desktop whose only state is its windows, on one 1920x1080 monitor. */
const withWindows = (windows: Window[]) =>
  scriptedDesktop((argv) =>
    JSON.stringify(argv[2] === "monitors" ? [{ width: 1920, height: 1080 }] : windows),
  );

async function settled<T>(running: Promise<T>): Promise<T> {
  // A rejection must reach the caller, not the timer loop.
  running.catch(() => {});
  await vi.runAllTimersAsync();
  return running;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("bug driver: window", () => {
  it("reportsAMinimizedWindowAsInTheDock", async () => {
    const { ctx } = withWindows([terminal({ workspace: { name: "special:minimized" } })]);
    const result = await settled(verbs.window(ctx, { expected: "in the dock" }));
    expect(result).toMatchObject({ window: "in the dock", place: "in the dock" });
  });

  it("namesTheWorkspaceAndStateOfAWindowThatDidNotReachTheDock", async () => {
    const { ctx } = withWindows([terminal({ floating: true, pinned: true, size: [1300, 900] })]);
    const result = await settled(verbs.window(ctx, { expected: "in the dock" }));
    expect(result).toEqual({
      window: "pinned pop-out",
      place: "on workspace 1, pinned pop-out",
      size: "1300x900",
      smallerThanScreen: true,
      captured: true,
    });
  });

  it("reportsAFloatedFullScreenWindowAsNeitherPinnedNorSmallerThanTheScreen", async () => {
    const { ctx } = withWindows([terminal({ floating: true, fullscreen: 2, size: [1920, 1080] })]);
    const result = await settled(verbs.window(ctx, { expected: "pinned pop-out" }));
    expect(result).toMatchObject({
      window: "full screen, floating, not pinned",
      smallerThanScreen: false,
    });
  });

  it("failsTheStepWhenTheDesktopDoesNotHoldExactlyOneWindow", async () => {
    const { ctx } = withWindows([terminal(), terminal({ focusHistoryID: 1 })]);
    await expect(settled(verbs.window(ctx, { expected: "in the dock" }))).rejects.toThrow(
      "expected one window on the desktop, found 2",
    );
  });
});

describe("bug driver: secondTerminal", () => {
  const folder = "~/Projects/notes:2026";

  it("reportsOneTerminalWhenNoSecondOneOpened", async () => {
    const { ctx } = withWindows([terminal({ title: `ada@desk:${folder}` })]);
    const result = await settled(verbs.secondTerminal(ctx, { folder }));
    expect(result).toEqual({ terminals: 1, newestInFolder: false, captured: true });
  });

  it("acceptsASecondTerminalOnlyWhenTheNewestIsInTheFolder", async () => {
    const first = terminal({ title: `ada@desk:${folder}`, focusHistoryID: 1 });
    const inFolder = withWindows([first, terminal({ title: `ada@desk:${folder}` })]);
    expect(await settled(verbs.secondTerminal(inFolder.ctx, { folder }))).toMatchObject({
      terminals: 2,
      newestInFolder: true,
    });
    const atHome = withWindows([first, terminal({ title: "ada@desk:~" })]);
    expect(await settled(verbs.secondTerminal(atHome.ctx, { folder }))).toMatchObject({
      terminals: 2,
      newestInFolder: false,
    });
  });

  it("doesNotCountAWindowThatIsNotATerminal", async () => {
    const { ctx } = withWindows([
      terminal({ title: `ada@desk:${folder}`, focusHistoryID: 1 }),
      terminal({ class: "org.omarchy.files", title: `ada@desk:${folder}` }),
    ]);
    const result = await settled(verbs.secondTerminal(ctx, { folder }));
    expect(result).toMatchObject({ terminals: 1, newestInFolder: false });
  });
});

describe("bug driver: clipboard", () => {
  it("namesTheTypesOfAClipboardThatOffersNoText", async () => {
    const { ctx } = scriptedDesktop((argv) =>
      argv.includes("--list-types")
        ? "application/x-dtsz\n"
        : { exitCode: 1, stdout: "", stderr: "not available as requested type" },
    );
    const result = await settled(verbs.holds(ctx, { text: "  Привет" }));
    expect(result).toEqual({
      offers: "no text, only application/x-dtsz",
      text: null,
      captured: true,
    });
  });

  it("returnsTheClipboardTextWithItsLeadingSpaces", async () => {
    const { ctx } = scriptedDesktop((argv) =>
      argv.includes("--list-types") ? "text/plain\n" : "  Hello",
    );
    const result = await settled(verbs.holds(ctx, { text: "  Hello" }));
    expect(result).toEqual({ offers: "text", text: "  Hello", captured: true });
  });

  it("copiesATextContainingAQuoteAsOneShellWord", async () => {
    const { ctx, done } = scriptedDesktop(() => "it's");
    const result = await settled(verbs.copy(ctx, { text: "it's" }));
    expect(result).toEqual({ copied: true });
    expect(done).toEqual([
      "exec printf %s 'it'\\''s' | wl-copy --type 'text/plain;charset=utf-8'",
    ]);
  });
});

describe("bug driver: region picker", () => {
  /**
   * A picker of `entries` rows that narrows to `matches` rows a few reads
   * after the text is typed, as the real menu does when a read overtakes the
   * keys. `opens` false: the picker never shows, only the four-row Region menu.
   */
  function scriptedPicker({ matches, opens = true }: { matches: number; opens?: boolean }) {
    let rows = opens ? 50 : 4;
    let readsUntilNarrowed = -1;
    const desktop = scriptedDesktop((argv) => {
      if (readsUntilNarrowed > 0) readsUntilNarrowed -= 1;
      else if (readsUntilNarrowed === 0) rows = matches;
      return String(Number(argv[5]) < rows);
    });
    const dispatch = desktop.ctx.dispatch.bind(desktop.ctx);
    desktop.ctx.dispatch = (async (action: Action) => {
      if (action.kind === "type" && action.payload.text === "Icelandic") readsUntilNarrowed = 2;
      return dispatch(action as never);
    }) as typeof desktop.ctx.dispatch;
    return desktop;
  }

  it("waitsForTheSearchToNarrowTheListBeforeJudgingIt", async () => {
    const { ctx } = scriptedPicker({ matches: 0 });
    const searched = await settled(verbs.search(ctx, { picker: "Formats", text: "Icelandic" }));
    expect(searched).toEqual({ opened: true, searched: true });
    expect(await settled(verbs.match(ctx))).toEqual({ picker: "lists no match", captured: true });
  });

  it("reportsAMatchWhenTheNarrowedListHasAnEntry", async () => {
    const { ctx } = scriptedPicker({ matches: 1 });
    await settled(verbs.search(ctx, { picker: "Language", text: "Icelandic" }));
    expect(await settled(verbs.match(ctx))).toEqual({ picker: "lists a match", captured: true });
  });

  it("typesNoSearchWhenThePickerNeverOpened", async () => {
    const { ctx, done } = scriptedPicker({ matches: 0, opens: false });
    const searched = await settled(verbs.search(ctx, { picker: "Formats", text: "Icelandic" }));
    expect(searched).toEqual({ opened: false, searched: false });
    expect(done).not.toContain("type Icelandic");
  });
});
