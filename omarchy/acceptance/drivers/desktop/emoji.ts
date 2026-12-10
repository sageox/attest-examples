// Omarchy's emoji picker: searched by typing, and Enter inserts the emoji
// into the focused window.
import type { VerbContext } from "@sageox/attest";
import { saveNote } from "./apps.js";
import { layer, press, pressBind, screenshot, settle, type } from "./desk.js";

const PICKER = "omarchy-emojis";

export const verbsMeta = {
  insert: { title: "Insert an emoji from the emoji picker" },
};

export const verbs = {
  /**
   * Opens the picker with the "Emojis" bind, types the emoji's name and
   * presses Enter on the first result. Omarchy pastes the emoji into the
   * focused window, here Ada's note, which is then saved so the Then step can
   * read what arrived. Reports whether anything reached the note.
   */
  async insert(ctx: VerbContext, body: { name: string }) {
    await pressBind(ctx, "Emojis");
    await layer(ctx, PICKER);
    await settle(ctx);
    await screenshot(ctx, "The emoji picker", "emoji-picker");

    await type(ctx, body.name);
    await settle(ctx);
    await screenshot(ctx, `The emoji picker searched for "${body.name}"`, "emoji-picker");

    await press(ctx, "Enter");
    await layer(ctx, PICKER, true);
    const inserted = await saveNote(ctx);
    await settle(ctx);
    return { inserted };
  },
};
