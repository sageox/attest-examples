// The background switcher: a carousel of the current theme's backgrounds.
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
} from "./desk.js";

const PICKER = "omarchy-image-selector";

/**
 * The picker labels a background by its file name, position prefix included
 * ("2 Quattro" for 2-quattro.webp); Omarchy names the current background
 * without it ("Quattro").
 */
export const backgroundName = (label: string) => label.replace(/^\d+ /, "");

const current = (ctx: VerbContext) =>
  inDesktop(ctx, ["omarchy-theme-bg-current"], "background-current");

// The selection under the carousel, read over the shell's own IPC so the step
// knows what Enter applies. It only observes: every change is a key press.
const pickerLabel = (ctx: VerbContext) =>
  inDesktop(
    ctx,
    ["omarchy-shell", "shell", "call", "omarchy.image-picker", "currentLabel", ""],
    "picker-label",
  );

export const verbsMeta = {
  pickNext: { title: "Pick the next background in the background switcher" },
  current: { title: "Check the desktop's background" },
};

export const verbs = {
  /**
   * Opens the switcher with the "Background switcher" bind, moves one
   * background to the right and applies it. The switcher has no search, so
   * Ada picks by position; the step reads which background that was, and
   * reports it with the one she had before.
   */
  async pickNext(ctx: VerbContext) {
    const previous = await current(ctx);
    await pressBind(ctx, "Background switcher");
    await layer(ctx, PICKER);
    await settle(ctx);
    const opened = await pickerLabel(ctx);
    await screenshot(ctx, "The background switcher", "background-switcher");

    await press(ctx, "Right");
    const next = await readUntil(
      () => pickerLabel(ctx),
      (label) => label !== opened,
    );
    await settle(ctx);
    await screenshot(ctx, `"${backgroundName(next)}" selected`, "background-switcher");

    await press(ctx, "Enter");
    await layer(ctx, PICKER, true);
    // The new background fades in; the picture after this step should show it.
    await settle(ctx, 1000);
    const picked = backgroundName(next);
    return { previous, picked, different: picked !== previous };
  },

  /**
   * Omarchy's own answer, read until it names the wanted background or a
   * short deadline passes: the background finishes applying after the
   * switcher closes.
   */
  async current(ctx: VerbContext, body: { background: string }) {
    const name = await readUntil(
      () => current(ctx),
      (now) => now === body.background,
    );
    const state = await desktopState(ctx);
    const captured = await screenshot(ctx, `Ada's desktop with ${name}`, "desktop");
    return {
      current: name,
      pickerOpen: state.layers.some((l) => l.namespace === PICKER),
      captured,
    };
  },
};
