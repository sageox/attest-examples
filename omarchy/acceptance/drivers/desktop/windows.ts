// Arranging windows with Omarchy's keybindings: two apps tiled side by side,
// and swapping them. Every verdict is Hyprland's own geometry, never pixels.
import type { VerbContext } from "@sageox/attest";
import {
  type Win,
  focusedWindow,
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

export const verbsMeta = {
  sideBySide: { title: "Check how two windows are tiled" },
  swap: { title: "Swap the focused window with its neighbour" },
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
};
