// Omarchy's keybindings help: a searchable list of every binding, which also
// runs the one Ada picks.
import type { VerbContext } from "@sageox/attest";
import { layer, press, pressBind, screenshot, settle, type } from "./desk.js";

export const verbsMeta = {
  runFromHelp: { title: "Find a binding in the keybindings help and run it" },
};

export const verbs = {
  /**
   * Opens the help with the "Keybindings" bind, types the binding's
   * description into its search and presses Enter on the first row, which
   * runs that binding. The help says nothing about its rows over IPC, so the
   * proof that it listed the binding is what the binding then does to the
   * desktop: that is the Then step's verdict.
   */
  async runFromHelp(ctx: VerbContext, body: { binding: string }) {
    await pressBind(ctx, "Keybindings");
    await layer(ctx, "omarchy-menu");
    await settle(ctx);
    await screenshot(ctx, "The keybindings help", "keybindings-help");

    await type(ctx, body.binding);
    await settle(ctx);
    const captured = await screenshot(
      ctx,
      `The keybindings help searched for "${body.binding}"`,
      "keybindings-help",
    );

    await press(ctx, "Enter");
    await layer(ctx, "omarchy-menu", true);
    await settle(ctx);
    return { searched: body.binding, captured };
  },
};
