// The System menu and the lock screen. Whether the session is locked is
// asked of Omarchy's lock service over the shell's IPC, never read off the
// screen.
import type { VerbContext } from "@sageox/attest";
import {
  desktopState,
  inDesktop,
  layer,
  press,
  pressBind,
  readUntil,
  screenshot,
  settle,
  type,
} from "./desk.js";

const MENU = "omarchy-menu";
// The throwaway password vm/build-base-image.sh gives the image's only user.
const PASSWORD = "omarchy";

const locked = async (ctx: VerbContext) =>
  (await inDesktop(ctx, ["omarchy-shell", "lock", "isLocked"], "lock-state")) === "true";

export const verbsMeta = {
  lockFromSystemMenu: { title: "Lock the screen from the System menu" },
  unlock: { title: "Unlock the screen with the password" },
  unlocked: { title: "Check that the desktop is back" },
};

export const verbs = {
  /** Opens the System menu with its bind, pictures it, and picks Lock by typing its label. */
  async lockFromSystemMenu(ctx: VerbContext) {
    const before = await locked(ctx);
    await pressBind(ctx, "System menu");
    await layer(ctx, MENU);
    await settle(ctx);
    await screenshot(ctx, "The System menu", "system-menu");
    await type(ctx, "Lock");
    await settle(ctx);
    await screenshot(ctx, '"Lock" found in the System menu', "system-menu");
    await press(ctx, "Enter");
    const after = await readUntil(() => locked(ctx), (now) => now);
    // The lock screen fades in over the desktop, and takes keys once shown.
    await settle(ctx, 1000);
    await screenshot(ctx, "The lock screen", "lock-screen");
    return { wasLocked: before, locked: after };
  },

  async unlock(ctx: VerbContext) {
    await type(ctx, PASSWORD);
    await settle(ctx);
    await screenshot(ctx, "The password typed on the lock screen", "lock-screen");
    await press(ctx, "Enter");
    const after = await readUntil(() => locked(ctx), (now) => !now);
    await settle(ctx, 1000);
    return { locked: after };
  },

  async unlocked(ctx: VerbContext) {
    const isLocked = await locked(ctx);
    const state = await desktopState(ctx);
    const captured = await screenshot(ctx, "Ada's desktop after unlocking", "desktop");
    return {
      locked: isLocked,
      barUp: state.layers.some((l) => l.namespace === "omarchy-bar"),
      windows: state.clients.length,
      captured,
    };
  },
};
