// The day-to-day drivers' own decisions against a scripted desktop: how they
// read Hyprland's and Omarchy's answers, and what they report when the
// desktop did not do what Ada asked. Omarchy, Hyprland and the keyboard are
// out of scope (the VM run covers them). Fake timers: a read-back deadline
// must not cost real time.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VerbContext } from "@sageox/attest";
import { backgroundName, verbs as background } from "./background.js";
import { imageSize, verbs as capture } from "./capture.js";
import { parseWindows, verbs as desk } from "./desk.js";
import { exactly } from "./launcher.js";
import { layerTop, verbs as topBar } from "./top-bar.js";
import { sideOf, verbs as windows } from "./windows.js";

type Action = { executor: string; kind: string; payload: Record<string, unknown> };

const client = (address: string, over: Record<string, unknown> = {}) => ({
  address,
  mapped: true,
  class: "foot",
  title: "terminal",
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

  it("findsTheBarAboveTheScreenInHyprctlsNestedLayers", () => {
    const layers = JSON.stringify({
      "Virtual-1": {
        levels: {
          "0": [{ namespace: "omarchy-background", y: 0 }],
          "2": [{ namespace: "omarchy-bar", y: -26 }],
        },
      },
    });
    expect(layerTop(layers, "omarchy-bar")).toBe(-26);
    expect(layerTop(layers, "omarchy-dock")).toBeNull();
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

describe("windows driver: focusedFrame", () => {
  it("tellsAFullScreenWindowFromATileBelowTheBar", async () => {
    const tiled = scriptedDesktop({ clients: [client("0xa")], layers: [bar(0)] });
    expect(await settled(windows.focusedFrame(tiled.ctx))).toEqual({
      fullScreen: false,
      floating: false,
      coversScreen: false,
      belowBar: true,
      captured: true,
    });
    // Out of full screen but floating: below the bar, yet not back in a tile.
    const floating = scriptedDesktop({
      clients: [client("0xa", { at: [200, 200], size: [800, 500], floating: true })],
      layers: [bar(0)],
    });
    expect(await settled(windows.focusedFrame(floating.ctx))).toMatchObject({
      fullScreen: false,
      floating: true,
      belowBar: true,
    });
    const full = scriptedDesktop({
      clients: [client("0xa", { at: [0, 0], size: [1920, 1080], fullscreen: 2 })],
      layers: [bar(0)],
    });
    expect(await settled(windows.focusedFrame(full.ctx))).toEqual({
      fullScreen: true,
      floating: false,
      coversScreen: true,
      belowBar: false,
      captured: true,
    });
  });
});

describe("top bar driver: hidden", () => {
  it("needsTheBarOffScreenAndTheWindowInItsStrip", async () => {
    const hidden = scriptedDesktop({ clients: [client("0xa", { at: [12, 12] })], layers: [bar(-26)] });
    expect(await settled(topBar.hidden(hidden.ctx))).toEqual({
      offScreen: true,
      windowTookItsSpace: true,
      captured: true,
    });
    const shown = scriptedDesktop({ clients: [client("0xa")], layers: [bar(0)] });
    expect(await settled(topBar.hidden(shown.ctx))).toMatchObject({
      offScreen: false,
      windowTookItsSpace: false,
    });
  });

  it("reportsABarThatNeverMoved", async () => {
    const { ctx } = scriptedDesktop({ layers: [bar(0)] });
    expect(await settled(topBar.toggle(ctx))).toEqual({ moved: false });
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
