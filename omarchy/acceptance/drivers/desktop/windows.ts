// Arranging windows with Omarchy's keybindings: swapping tiles, moving a
// window between workspaces, full screen. Every verdict is Hyprland's own
// geometry and flags, never pixels.
import type { VerbContext } from "@sageox/attest";
import {
  type Win,
  desktopState,
  focusedWindow,
  inDesktop,
  pressBind,
  readUntil,
  screenshot,
  settle,
  windows,
} from "./desk.js";

/** Which half the focused window's tile is in, next to exactly one other tiled window. */
export function sideOf(focused: Win | null, all: Win[]): "left" | "right" | null {
  if (focused === null) return null;
  const tiles = all.filter((w) => w.workspace === focused.workspace && !w.floating);
  const other = tiles.find((w) => w.address !== focused.address);
  if (tiles.length !== 2 || other === undefined || focused.at[0] === other.at[0]) return null;
  return focused.at[0] < other.at[0] ? "left" : "right";
}

const activeWorkspace = async (ctx: VerbContext): Promise<string> =>
  String(JSON.parse(await inDesktop(ctx, ["hyprctl", "-j", "activeworkspace"], "workspace")).id);

export const verbsMeta = {
  sideBySide: { title: "Check how two windows are tiled" },
  swap: { title: "Swap the focused window with its neighbour" },
  sendToWorkspace: { title: "Move the focused window to a workspace" },
  switchWorkspace: { title: "Switch to a workspace" },
  workspace: { title: "Check the workspace Ada is on" },
  toggleFullScreen: { title: "Toggle full screen on the focused window" },
  focusedFrame: { title: "Check the focused window's frame" },
};

export const verbs = {
  async sideBySide(ctx: VerbContext) {
    const [all, focused] = [await windows(ctx), await focusedWindow(ctx)];
    const here = all.filter((w) => w.workspace === focused?.workspace);
    const captured = await screenshot(ctx, "Two windows side by side", "desktop");
    return {
      windows: here.length,
      tiled: here.every((w) => !w.floating),
      focused: sideOf(focused, all),
      captured,
    };
  },

  /**
   * Presses "Swap window to the left" or "... right" and waits for Hyprland
   * to report that same window at a new position. Reports the side it left
   * and the side it reached; a swap that did nothing reports the same side.
   * The window is followed by its address: a key that only moved focus to the
   * neighbour would otherwise read as a swap.
   */
  async swap(ctx: VerbContext, body: { direction: string }) {
    const before = await focusedWindow(ctx);
    const from = sideOf(before, await windows(ctx));
    await pressBind(ctx, `Swap window to the ${body.direction}`);
    const after = await readUntil(
      async () => (await windows(ctx)).find((w) => w.address === before?.address) ?? null,
      (now) => now?.at[0] !== before?.at[0],
    );
    // Tiles slide to their new places; the picture should show them arrived.
    await settle(ctx);
    return { from, to: sideOf(after, await windows(ctx)) };
  },

  /** Presses "Move window to workspace N", which takes Ada along with the window. */
  async sendToWorkspace(ctx: VerbContext, body: { workspace: string }) {
    const moved = await focusedWindow(ctx);
    await pressBind(ctx, `Move window to workspace ${body.workspace}`);
    const landed = await readUntil(
      async () => (await windows(ctx)).find((w) => w.address === moved?.address)?.workspace ?? null,
      (name) => name === body.workspace,
    );
    await settle(ctx);
    return { windowOn: landed };
  },

  async switchWorkspace(ctx: VerbContext, body: { workspace: string }) {
    await pressBind(ctx, `Switch to workspace ${body.workspace}`);
    const on = await readUntil(
      () => activeWorkspace(ctx),
      (id) => id === body.workspace,
    );
    await settle(ctx);
    return { on };
  },

  /** Strings, since a step's "2" and "1 window" arrive as text. */
  async workspace(ctx: VerbContext) {
    const state = await desktopState(ctx);
    const name = state.workspace?.name ?? null;
    const captured = await screenshot(ctx, `Workspace ${name}`, "desktop");
    return {
      on: state.workspace === null ? null : String(state.workspace.id),
      windows: String(state.clients.filter((w) => w.workspace === name).length),
      focusedHere: state.activeWindow !== null && state.activeWindow.workspace === name,
      captured,
    };
  },

  async toggleFullScreen(ctx: VerbContext) {
    const before = await focusedWindow(ctx);
    await pressBind(ctx, "Full screen");
    const after = await readUntil(
      () => focusedWindow(ctx),
      (now) => (now?.fullscreen ?? 0) !== (before?.fullscreen ?? 0),
    );
    await settle(ctx);
    return {
      was: (before?.fullscreen ?? 0) !== 0,
      is: (after?.fullscreen ?? 0) !== 0,
      changed: (after?.fullscreen ?? 0) !== (before?.fullscreen ?? 0),
    };
  },

  /**
   * Hyprland's full-screen flag for the focused window, and its frame against
   * the monitor's and the bar's: full screen covers both, a tile starts below
   * the bar.
   */
  async focusedFrame(ctx: VerbContext) {
    const focused = await focusedWindow(ctx);
    const state = await desktopState(ctx);
    const monitor = state.monitors.find((m) => m.focused) ?? state.monitors[0];
    const bar = state.layers.find((l) => l.namespace === "omarchy-bar");
    const captured = await screenshot(ctx, "The focused window", "desktop");
    if (focused === null || monitor === undefined || bar === undefined)
      return { fullScreen: null, floating: null, coversScreen: null, belowBar: null, captured };
    return {
      fullScreen: focused.fullscreen !== 0,
      floating: focused.floating,
      coversScreen:
        focused.at[0] === monitor.x &&
        focused.at[1] === monitor.y &&
        // Windows are measured in layout units, monitors in pixels.
        focused.size[0] === Math.round(monitor.width / monitor.scale) &&
        focused.size[1] === Math.round(monitor.height / monitor.scale),
      belowBar: focused.at[1] >= bar.at[1] + bar.size[1],
      captured,
    };
  },
};
