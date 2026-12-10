// The Omarchy menu: walking from the root through its submenus to an entry.
import type { VerbContext } from "@sageox/attest";
import { desktopState, layer, press, pressBind, screenshot, settle, type } from "./desk.js";

const MENU = "omarchy-menu";

/** Which edge of the screen the bar is on, from Hyprland's layers and monitors. */
async function barEdge(ctx: VerbContext): Promise<"top" | "bottom" | "elsewhere" | null> {
  const state = await desktopState(ctx);
  const bar = state.layers.find((l) => l.namespace === "omarchy-bar");
  const monitor = state.monitors.find((m) => m.focused) ?? state.monitors[0];
  if (bar === undefined || monitor === undefined) return null;
  if (bar.at[1] === 0 && bar.size[0] > bar.size[1]) return "top";
  // Layers are measured in layout units, monitors in pixels.
  const bottom = Math.round(monitor.height / monitor.scale);
  return bar.at[1] + bar.size[1] === bottom ? "bottom" : "elsewhere";
}

export const verbsMeta = {
  choose: { title: "Choose an entry from the Omarchy menu" },
  bar: { title: "Check which edge the bar is on" },
};

export const verbs = {
  /**
   * Opens the menu with the "Omarchy menu" bind and walks the path, one
   * label at a time ("Appearance > Menu Bar > Position Bar > Bottom Bar"):
   * typing a label into the menu's search ranks an exact label in the open
   * menu first, and Enter goes in. Each level is pictured before Ada leaves
   * it. The last label is an entry that acts and closes the menu; a label the
   * menu does not have leaves it open, and the wait for it to close then
   * fails the step. Reports the bar's edge before and after, for the paths
   * that move it.
   */
  async choose(ctx: VerbContext, body: { path: string }) {
    const labels = body.path.split(">").map((label) => label.trim());
    const from = await barEdge(ctx);
    await pressBind(ctx, "Omarchy menu");
    await layer(ctx, MENU);
    await settle(ctx);
    await screenshot(ctx, "The Omarchy menu", "omarchy-menu");
    for (const [index, label] of labels.entries()) {
      await type(ctx, label);
      await settle(ctx);
      if (index === labels.length - 1)
        await screenshot(ctx, `"${label}" found in the menu`, "omarchy-menu");
      await press(ctx, "Enter");
      if (index < labels.length - 1) {
        await settle(ctx);
        await screenshot(ctx, `The ${label} menu`, "omarchy-menu");
      }
    }
    await layer(ctx, MENU, true);
    // The bar slides to its new edge and the windows make room.
    await settle(ctx, 1000);
    const to = await barEdge(ctx);
    return { from, to, moved: from !== to };
  },

  async bar(ctx: VerbContext) {
    const edge = await barEdge(ctx);
    const state = await desktopState(ctx);
    const captured = await screenshot(ctx, `Ada's desktop with the bar at the ${edge}`, "desktop");
    return { edge, menuOpen: state.layers.some((l) => l.namespace === MENU), captured };
  },
};
