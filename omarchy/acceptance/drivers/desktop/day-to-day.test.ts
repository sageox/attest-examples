// The day-to-day drivers' own decisions against a scripted desktop: how they
// read Hyprland's and Omarchy's answers, and what they report when the
// desktop did not do what Ada asked. Omarchy, Hyprland and the keyboard are
// out of scope (the VM run covers them). Fake timers: a read-back deadline
// must not cost real time.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VerbContext } from "@sageox/attest";
import { READ_NOTE, verbs as apps } from "./apps.js";
import { backgroundName, verbs as background } from "./background.js";
import { imageSize, verbs as capture } from "./capture.js";
import { parseWindows, verbs as desk } from "./desk.js";
import { verbs as emoji } from "./emoji.js";
import { exactly } from "./launcher.js";
import { verbs as lock } from "./lock.js";
import { verbs as menu } from "./menu.js";
import { verbs as notifications } from "./notifications.js";
import { verbs as quake } from "./quake.js";
import { sideOf, verbs as windows } from "./windows.js";

type Action = { executor: string; kind: string; payload: Record<string, unknown> };

const client = (address: string, over: Record<string, unknown> = {}) => ({
  address,
  mapped: true,
  class: "folio",
  title: "Home",
  workspace: { id: 1, name: "1" },
  at: [12, 38],
  size: [941, 1030],
  floating: false,
  fullscreen: 0,
  ...over,
});
const MONITOR = { name: "Virtual-1", width: 1920, height: 1080, x: 0, y: 0, scale: 1, focused: true };
const bar = (y: number) => ({ namespace: "omarchy-bar", at: [0, y], size: [1920, 26] });

/**
 * A desktop that answers from a script: `hyprctl` and Omarchy's commands by
 * name, key presses through `onPress`. `clients[0]` has the focus.
 */
function scriptedDesktop(script: {
  clients?: Record<string, unknown>[];
  layers?: Record<string, unknown>[];
  commands?: Record<string, () => string>;
  onPress?: (payload: Record<string, unknown>) => void;
}) {
  const desktop = { clients: script.clients ?? [], layers: script.layers ?? [], pressed: [] as unknown[] };
  const windowOf = (c: Record<string, unknown>) => ({
    ...c,
    workspace: (c.workspace as { name: string }).name,
  });
  const answers: Record<string, () => string> = {
    "hyprctl -j clients": () => JSON.stringify(desktop.clients),
    "hyprctl -j activewindow": () => JSON.stringify(desktop.clients[0] ?? {}),
    "hyprctl -j layers": () =>
      JSON.stringify({
        "Virtual-1": {
          levels: {
            "2": desktop.layers.map((l) => ({ namespace: l.namespace, y: (l.at as number[])[1] })),
          },
        },
      }),
    ...script.commands,
  };
  function act(action: Action): unknown {
    const p = action.payload;
    if (action.kind === "run") {
      // `sh -c <script> in-desktop <argv...>`: the command the desktop is asked.
      const argv = (p.args as string[]).slice(3);
      const asked = argv[0] === "sh" ? String(argv[2]) : argv.join(" ");
      const answer = answers[asked];
      if (answer === undefined) return { exitCode: 127, stdout: "", stderr: `${asked}: not found` };
      return { exitCode: 0, stdout: `${answer()}\n`, stderr: "" };
    }
    if (action.kind === "press") {
      desktop.pressed.push(p.bind ? (p.bind as { description: string }).description : p.keys);
      script.onPress?.(p);
    } else if (action.kind === "state") {
      return {
        clients: desktop.clients.map(windowOf),
        activeWindow: desktop.clients[0] ? windowOf(desktop.clients[0]) : null,
        layers: desktop.layers,
        monitors: [MONITOR],
        workspace: { id: 1, name: "1", monitor: "Virtual-1", windows: desktop.clients.length },
      };
    } else if (action.kind === "screenshot") {
      return { captured: true };
    }
    return {};
  }
  const ctx = {
    async dispatch(action: Action) {
      return { status: "completed", raw: act(action) };
    },
  } as unknown as VerbContext;
  return { ctx, desktop };
}

async function settled<T>(running: Promise<T>): Promise<T> {
  await vi.runAllTimersAsync();
  return running;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("reading the desktop", () => {
  it("leavesOutWindowsHyprlandTracksButDoesNotShow", () => {
    const listed = parseWindows(
      JSON.stringify([client("0xa"), client("0xb", { mapped: false }), client("0xc", { fullscreen: 2 })]),
    );
    expect(listed.map((w) => [w.address, w.workspace, w.fullscreen])).toEqual([
      ["0xa", "1", 0],
      ["0xc", "1", 2],
    ]);
  });

  it("readsAPngsSizeAndRefusesOtherFiles", () => {
    expect(imageSize("PNG image data, 1896 x 1030, 8-bit/color RGBA, non-interlaced")).toEqual([1896, 1030]);
    expect(imageSize("JPEG image data, JFIF standard 1.01, 1896 x 1030")).toBeNull();
    expect(imageSize("cannot open `x' (No such file or directory)")).toBeNull();
  });

  it("namesABackgroundWithoutThePickersPositionPrefix", () => {
    expect(backgroundName("2 Quattro")).toBe("Quattro");
    expect(backgroundName("Omarchy")).toBe("Omarchy");
    expect(backgroundName("10 Sunset Lake 2")).toBe("Sunset Lake 2");
  });

  it("matchesAnAppTitleLiterallyNotAsAPattern", () => {
    expect(new RegExp(exactly("C++ (beta)")).test("C++ (beta)")).toBe(true);
    expect(new RegExp(exactly("Calc.")).test("Calcs")).toBe(false);
    expect(new RegExp(exactly("Calculator")).test("Calculator 2")).toBe(false);
  });
});

describe("windows driver: which side the focused window is on", () => {
  const [left, right] = parseWindows(JSON.stringify([client("0xa"), client("0xb", { at: [967, 38] })]));

  it("saysLeftOrRightForTwoTiles", () => {
    expect(sideOf(left ?? null, [left!, right!])).toBe("left");
    expect(sideOf(right ?? null, [left!, right!])).toBe("right");
  });

  it("saysNeitherWhenTheNeighbourFloatsOrIsOnAnotherWorkspace", () => {
    const [floating] = parseWindows(JSON.stringify([client("0xb", { at: [967, 38], floating: true })]));
    const [elsewhere] = parseWindows(
      JSON.stringify([client("0xb", { at: [967, 38], workspace: { id: 2, name: "2" } })]),
    );
    expect(sideOf(left ?? null, [left!, floating!])).toBeNull();
    expect(sideOf(left ?? null, [left!, elsewhere!])).toBeNull();
    expect(sideOf(null, [left!, right!])).toBeNull();
  });

  it("reportsTheSameSideWhenASwapDidNothing", async () => {
    const { ctx, desktop } = scriptedDesktop({
      clients: [client("0xb", { at: [967, 38] }), client("0xa")],
    });
    const result = await settled(windows.swap(ctx, { direction: "left" }));
    expect(result).toEqual({ from: "right", to: "right" });
    expect(desktop.pressed).toEqual(["Swap window to the left"]);
  });

  it("reportsTheSameSideWhenTheKeyOnlyMovedFocusToTheNeighbour", async () => {
    const clients = [client("0xb", { at: [967, 38] }), client("0xa")];
    const { ctx } = scriptedDesktop({
      clients,
      // The first client is the focused one: focus moves left, no tile moves.
      onPress: () => clients.reverse(),
    });
    expect(await settled(windows.swap(ctx, { direction: "left" }))).toEqual({ from: "right", to: "right" });
  });

  it("reportsBothSidesWhenTheSwapLands", async () => {
    const clients = [client("0xb", { at: [967, 38] }), client("0xa")];
    const { ctx } = scriptedDesktop({
      clients,
      onPress: () => {
        clients[0] = client("0xb");
        clients[1] = client("0xa", { at: [967, 38] });
      },
    });
    expect(await settled(windows.swap(ctx, { direction: "left" }))).toEqual({ from: "right", to: "left" });
  });
});

describe("Quake console driver", () => {
  it("ignoresTheMappedWindowOfAHiddenConsole", async () => {
    const workspace = { name: "special:qconsole" };
    let visible = false;
    const { ctx } = scriptedDesktop({
      clients: [client("0xa", { workspace, size: [1200, 600] })],
      commands: {
        "hyprctl -j monitors": () => JSON.stringify([{ specialWorkspace: visible ? workspace : { name: "" } }]),
      },
    });
    expect((await quake.measure(ctx)).ratio).toBeNull();
    visible = true;
    expect((await quake.measure(ctx)).ratio).toBe("2:1");
  });
});

describe("apps driver", () => {
  it("refusesAnAppItHasNoKeybindingFor", async () => {
    const { ctx } = scriptedDesktop({});
    await expect(apps.open(ctx, { app: "Paint" })).rejects.toThrow('no keybinding known for "Paint"');
  });

  it("readsTheNoteWithItsIndentationAndTrailingSpace", async () => {
    const { ctx } = scriptedDesktop({ commands: { [READ_NOTE]: () => "[  Hello \n]" } });
    expect(await settled(apps.noteSays(ctx, { file: "note.md", text: "  Hello " }))).toEqual({
      says: "  Hello ",
      captured: true,
    });
  });

  it("readsAMissingNoteAsEmpty", async () => {
    const { ctx } = scriptedDesktop({ commands: { [READ_NOTE]: () => "[]" } });
    expect(await settled(apps.noteSays(ctx, { file: "note.md", text: "" }))).toMatchObject({ says: "" });
  });

  it("reportsNoWindowOpenedWhenTheKeyStartedNothing", async () => {
    const { ctx, desktop } = scriptedDesktop({});
    const running = apps.open(ctx, { app: "Files" });
    running.catch(() => {});
    expect(await settled(running)).toMatchObject({ opened: 0, windows: 0, focused: false });
    expect(desktop.pressed).toEqual(["File manager"]);
  });

  it("countsOnlyWindowsOfTheAppAndSaysTheCalculatorFloats", async () => {
    const { ctx, desktop } = scriptedDesktop({
      clients: [client("0xa", { class: "folio" })],
      onPress: () => desktop.clients.unshift(client("0xb", { class: "omacalc", floating: true })),
    });
    expect(await settled(apps.open(ctx, { app: "Calculator" }))).toEqual({
      opened: 1,
      windows: 2,
      focused: true,
      placed: "floating",
    });
  });

  it("refusesToTypeASumWhenTheCalculatorIsNotFocused", async () => {
    const { ctx } = scriptedDesktop({ clients: [client("0xa", { class: "folio" })] });
    await expect(apps.calculate(ctx, { sum: "1+1" })).rejects.toThrow("the Calculator does not have the focus");
  });

  it("reportsNoAnswerWhenNothingWasCopied", async () => {
    const { ctx } = scriptedDesktop({ clients: [client("0xa", { class: "omacalc" })] });
    expect(await settled(apps.calculate(ctx, { sum: "1+1" }))).toEqual({ copied: false });
    expect(await settled(apps.answer(ctx))).toEqual({ answer: null, captured: true });
  });

  it("returnsTheCopiedAnswerAsTheCalculatorWroteIt", async () => {
    const { ctx } = scriptedDesktop({
      clients: [client("0xa", { class: "omacalc" })],
      commands: { "wl-paste --no-newline --type text": () => "5.55111512312578e-17" },
    });
    expect(await settled(apps.answer(ctx))).toMatchObject({ answer: "5.55111512312578e-17" });
  });
});

describe("emoji driver: insert", () => {
  const note = (title: string) => client("0xa", { class: "omawrite", title });

  it("savesTheNoteOnceWriteMarksItChanged", async () => {
    const { ctx, desktop } = scriptedDesktop({
      clients: [note("launch.md - Write")],
      onPress: (p) => {
        if (p.keys === "Enter") desktop.clients[0] = note("* launch.md - Write");
        if (p.keys === "Ctrl+S") desktop.clients[0] = note("launch.md - Write");
      },
    });
    expect(await settled(emoji.insert(ctx, { name: "rocket" }))).toEqual({ inserted: true });
    expect(desktop.pressed).toEqual(["Emojis", "Enter", "Ctrl+S"]);
  });

  it("reportsNothingInsertedAndSavesNothingWhenTheNoteNeverChanges", async () => {
    const { ctx, desktop } = scriptedDesktop({ clients: [note("launch.md - Write")] });
    expect(await settled(emoji.insert(ctx, { name: "rocket" }))).toEqual({ inserted: false });
    expect(desktop.pressed).not.toContain("Ctrl+S");
  });
});

describe("menu driver: bar", () => {
  it("namesTheEdgeTheBarLayerIsAgainst", async () => {
    const top = scriptedDesktop({ layers: [bar(0)] });
    expect(await settled(menu.bar(top.ctx))).toEqual({ edge: "top", menuOpen: false, captured: true });
    const bottom = scriptedDesktop({ layers: [bar(1054), { namespace: "omarchy-menu", at: [0, 0], size: [1920, 1080] }] });
    expect(await settled(menu.bar(bottom.ctx))).toEqual({ edge: "bottom", menuOpen: true, captured: true });
    // Hidden above the screen: neither edge.
    const hidden = scriptedDesktop({ layers: [bar(-26)] });
    expect(await settled(menu.bar(hidden.ctx))).toMatchObject({ edge: "elsewhere" });
  });

  it("reportsTheSameEdgeWhenTheMenuEntryMovedNothing", async () => {
    const { ctx, desktop } = scriptedDesktop({ layers: [bar(0)] });
    const result = await settled(menu.choose(ctx, { path: "Appearance > Menu Bar > Position Bar > Bottom Bar" }));
    expect(result).toEqual({ from: "top", to: "top", moved: false });
    expect(desktop.pressed).toEqual(["Omarchy menu", "Enter", "Enter", "Enter", "Enter"]);
  });
});

describe("lock driver", () => {
  it("reportsAScreenThatNeverLocked", async () => {
    const { ctx } = scriptedDesktop({ commands: { "omarchy-shell lock isLocked": () => "false" } });
    expect(await settled(lock.lockFromSystemMenu(ctx))).toEqual({ wasLocked: false, locked: false });
  });

  it("reportsAScreenThatStayedLockedAfterThePassword", async () => {
    const { ctx } = scriptedDesktop({ commands: { "omarchy-shell lock isLocked": () => "true" } });
    expect(await settled(lock.unlock(ctx))).toEqual({ locked: true });
    expect(await settled(lock.unlocked(ctx))).toMatchObject({ locked: true, barUp: false });
  });
});

describe("notifications driver", () => {
  const counting = (counts: number[]) => {
    let last = counts[0] ?? 0;
    return scriptedDesktop({
      commands: { "omarchy-shell notifications count": () => String((last = counts.shift() ?? last)) },
    });
  };

  it("reportsNoCardDismissedWhenTheCountNeverChanges", async () => {
    const { ctx } = counting([2]);
    expect(await settled(notifications.dismiss(ctx, { which: "last notification" }))).toEqual({ dismissed: 0 });
  });

  it("reportsHowManyCardsTheHistoryAdded", async () => {
    const { ctx, desktop } = counting([2, 2, 4]);
    expect(await settled(notifications.openHistory(ctx))).toEqual({ added: 2 });
    expect(desktop.pressed).toEqual(["Open notification history"]);
  });

  it("reportsNothingAddedWhenASecondOpenLeavesTheSameCards", async () => {
    const { ctx } = counting([2]);
    expect(await settled(notifications.openHistory(ctx))).toEqual({ added: 0 });
  });

  it("reportsCardsStillOnScreenWhenTheyNeverTimeOut", async () => {
    const { ctx } = counting([0, 2]);
    expect(await settled(notifications.arrive(ctx, { stay: false }))).toEqual({ arrived: 2, showing: 2 });
  });

  it("countsAsTextForAStepsNumber", async () => {
    const { ctx } = counting([4]);
    expect(await settled(notifications.showing(ctx))).toEqual({ showing: "4", captured: true });
  });
});

describe("capture driver: saved", () => {
  const folder = (names: string[], described: string) => ({
    'ls -1 -- "$(xdg-user-dir PICTURES)/Screenshots" 2>/dev/null || true': () => names.join("\n"),
    'file -b -- "$(xdg-user-dir PICTURES)/Screenshots/$1"': () => described,
  });

  it("acceptsOnePngExactlyTheWindowsSize", async () => {
    const { ctx } = scriptedDesktop({
      clients: [client("0xa")],
      commands: folder(["shot.png"], "PNG image data, 941 x 1030, 8-bit/color RGBA, non-interlaced"),
    });
    expect(await settled(capture.saved(ctx))).toEqual({ pictures: 1, png: true, windowSized: true });
  });

  it("refusesAPictureOfTheWholeScreen", async () => {
    const { ctx } = scriptedDesktop({
      clients: [client("0xa")],
      commands: folder(["shot.png"], "PNG image data, 1920 x 1080, 8-bit/color RGBA, non-interlaced"),
    });
    expect(await settled(capture.saved(ctx))).toEqual({ pictures: 1, png: true, windowSized: false });
  });

  it("reportsAnEmptyFolder", async () => {
    const { ctx } = scriptedDesktop({ clients: [client("0xa")], commands: folder([], "") });
    expect(await settled(capture.saved(ctx))).toEqual({ pictures: 0, png: false, windowSized: false });
  });
});

describe("background driver: pickNext", () => {
  const backgrounds = ["0 Liftoff", "1 Winding Road"];

  it("reportsTheBackgroundOneToTheRightUnderOmarchysName", async () => {
    const omarchy = { selected: 0, current: "Liftoff" };
    const { ctx, desktop } = scriptedDesktop({
      commands: {
        "omarchy-theme-bg-current": () => omarchy.current,
        "omarchy-shell shell call omarchy.image-picker currentLabel ": () => backgrounds[omarchy.selected]!,
      },
      onPress: (p) => {
        if (p.keys === "Right") omarchy.selected = (omarchy.selected + 1) % backgrounds.length;
        if (p.keys === "Enter") omarchy.current = backgroundName(backgrounds[omarchy.selected]!);
      },
    });
    expect(await settled(background.pickNext(ctx))).toEqual({
      previous: "Liftoff",
      picked: "Winding Road",
      different: true,
    });
    expect(desktop.pressed).toEqual(["Background switcher", "Right", "Enter"]);
    expect(omarchy.current).toBe("Winding Road");
  });

  it("saysNothingChangedWhenTheThemeHasOneBackground", async () => {
    const { ctx } = scriptedDesktop({
      commands: {
        "omarchy-theme-bg-current": () => "Liftoff",
        "omarchy-shell shell call omarchy.image-picker currentLabel ": () => "0 Liftoff",
      },
    });
    expect(await settled(background.pickNext(ctx))).toMatchObject({ picked: "Liftoff", different: false });
  });
});

describe("desk driver: noneLeft", () => {
  it("countsTheWindowsStillOpenAtTheDeadline", async () => {
    const { ctx } = scriptedDesktop({ clients: [client("0xa")], layers: [{ namespace: "omarchy-menu" }] });
    expect(await settled(desk.noneLeft(ctx))).toEqual({ windows: 1, menuOpen: true, captured: true });
  });
});
