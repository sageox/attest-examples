// Omarchy's app launcher: the grid of installed apps, searched by typing.
import type { VerbContext } from "@sageox/attest";
import {
  desktopState,
  layer,
  press,
  pressBind,
  screenshot,
  settle,
  type,
  windowShown,
} from "./desk.js";

const LAUNCHER = "omarchy-dock-apps";

/** A regex source matching exactly this text, for the executor's title selector. */
export const exactly = (text: string) => `^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`;

export const verbsMeta = {
  start: { title: "Start an app by name from the app launcher" },
  front: { title: "Check which window is in front" },
};

export const verbs = {
  /**
   * Opens the launcher with the "Apps" bind, types the app's name and presses
   * Enter on the first result. The app must then show a window titled exactly
   * that name; if it never does, the wait fails the step with the windows
   * Hyprland does show.
   */
  async start(ctx: VerbContext, body: { app: string }) {
    await pressBind(ctx, "Apps");
    await layer(ctx, LAUNCHER);
    await settle(ctx);
    await screenshot(ctx, "The app launcher", "app-launcher");

    await type(ctx, body.app);
    await settle(ctx);
    await screenshot(ctx, `The app launcher searched for "${body.app}"`, "app-launcher");

    await press(ctx, "Enter");
    await windowShown(ctx, { title: exactly(body.app) });
    await layer(ctx, LAUNCHER, true);
    await settle(ctx);
    return { started: body.app };
  },

  async front(ctx: VerbContext) {
    const state = await desktopState(ctx);
    const captured = await screenshot(ctx, "Ada's desktop with the app in front", "desktop");
    return {
      title: state.activeWindow?.title ?? null,
      windows: state.clients.length,
      launcherOpen: state.layers.some((l) => l.namespace === LAUNCHER),
      captured,
    };
  },
};
