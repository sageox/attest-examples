// Type-only imports: a driver is bundled into the session, which never imports
// the framework or the executor's host module. Actions are typed literals.
import type { VerbContext } from "@sageox/attest";
import type {
  HyprlandScreenshotAction,
  HyprlandState,
  HyprlandStateAction,
} from "@sageox/attest/executors/hyprland";

async function desktopState(ctx: VerbContext): Promise<HyprlandState> {
  const action: HyprlandStateAction = { executor: "hyprland", kind: "state", payload: {} };
  const result = await ctx.dispatch(action);
  if (result.status !== "completed") throw new Error("Hyprland did not report its state");
  return result.raw;
}

export const verbs = {
  async fresh(ctx: VerbContext) {
    const state = await desktopState(ctx);
    return { monitorUp: state.monitors.length > 0, windows: state.clients.length };
  },

  async bar(ctx: VerbContext) {
    const state = await desktopState(ctx);
    const bar = state.layers.find((layer) => layer.namespace === "omarchy-bar");
    const shot: HyprlandScreenshotAction = {
      executor: "hyprland",
      kind: "screenshot",
      payload: { label: "Desktop with the Omarchy bar", screen: "desktop" },
    };
    const captured = await ctx.dispatch(shot);
    return {
      present: bar !== undefined,
      top: bar?.at[1] ?? null,
      captured: captured.status === "completed" && captured.raw.captured,
    };
  },
};
