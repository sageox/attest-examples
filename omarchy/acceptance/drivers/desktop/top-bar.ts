// Omarchy's top bar: the "Toggle top bar" bind slides it off the screen and
// back, and tiled windows take or give back its strip.
import type { VerbContext } from "@sageox/attest";
import {
  desktopState,
  focusedWindow,
  inDesktop,
  pressBind,
  readUntil,
  screenshot,
  settle,
} from "./desk.js";

const BAR = "omarchy-bar";

/**
 * The top edge of a layer in `hyprctl -j layers`, which nests layers under
 * monitor and level; null when no layer has that namespace.
 */
export function layerTop(json: string, namespace: string): number | null {
  const walk = (node: unknown): number | null => {
    if (typeof node !== "object" || node === null) return null;
    if (!Array.isArray(node)) {
      const layer = node as Record<string, unknown>;
      if (layer.namespace === namespace && typeof layer.y === "number") return layer.y;
    }
    for (const child of Object.values(node)) {
      const top = walk(child);
      if (top !== null) return top;
    }
    return null;
  };
  return walk(JSON.parse(json));
}

const barTop = async (ctx: VerbContext) =>
  layerTop(await inDesktop(ctx, ["hyprctl", "-j", "layers"], "layers"), BAR);

export const verbsMeta = {
  toggle: { title: "Toggle the top bar with its keybinding" },
  hidden: { title: "Check that the top bar is off the screen" },
};

export const verbs = {
  async toggle(ctx: VerbContext) {
    const before = await barTop(ctx);
    await pressBind(ctx, "Toggle top bar");
    const after = await readUntil(
      () => barTop(ctx),
      (top) => top !== before,
    );
    // The bar slides and the tiles resize; the picture should show them done.
    await settle(ctx);
    return { moved: after !== before };
  },

  /**
   * A hidden bar is still a layer, moved above the top edge of the screen.
   * The focused tile proves the space was given back: it starts inside the
   * strip the bar used to reserve.
   */
  async hidden(ctx: VerbContext) {
    const window = await focusedWindow(ctx);
    const state = await desktopState(ctx);
    const bar = state.layers.find((l) => l.namespace === BAR);
    const captured = await screenshot(ctx, "Ada's desktop without the top bar", "desktop");
    return {
      offScreen: bar === undefined ? null : bar.at[1] + bar.size[1] <= 0,
      windowTookItsSpace:
        bar === undefined || window === null ? null : window.at[1] < bar.size[1],
      captured,
    };
  },
};
