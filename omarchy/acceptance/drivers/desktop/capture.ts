// Omarchy's own screenshot tool: the "Screenshot" bind opens a capture
// overlay, and a click on a window captures that window to a file.
import type { VerbContext } from "@sageox/attest";
import {
  clickWindow,
  focusedWindow,
  inDesktop,
  layer,
  pressBind,
  readUntil,
  screenshot,
  settle,
} from "./desk.js";

const OVERLAY = "omasnap";

/** The pictures in Ada's screenshots folder, oldest name first. None when the folder is not there yet. */
async function pictures(ctx: VerbContext): Promise<string[]> {
  const listing = await inDesktop(
    ctx,
    ["sh", "-c", 'ls -1 -- "$(xdg-user-dir PICTURES)/Screenshots" 2>/dev/null || true'],
    "screenshots-folder",
  );
  return listing.split("\n").filter((name) => name !== "");
}

/** Width and height from `file`'s description of an image ("PNG image data, 1896 x 1030, ..."). */
export function imageSize(described: string): [number, number] | null {
  const found = /^PNG image data, (\d+) x (\d+),/.exec(described);
  return found ? [Number(found[1]), Number(found[2])] : null;
}

export const verbsMeta = {
  captureWindow: { title: "Capture the focused window with Omarchy's screenshot tool" },
  saved: { title: "Look in Ada's screenshots folder" },
};

export const verbs = {
  /**
   * Presses the "Screenshot" bind, waits for the capture overlay, and clicks
   * the middle of the focused window, which captures that window. Done when
   * the overlay is gone and one more picture is in the folder.
   */
  async captureWindow(ctx: VerbContext) {
    const target = await focusedWindow(ctx);
    if (target === null) throw new Error("no window has focus, so there is none to capture");
    const before = await pictures(ctx);

    await pressBind(ctx, "Screenshot");
    await layer(ctx, OVERLAY);
    await settle(ctx);
    await screenshot(ctx, "The capture overlay", "capture-overlay");

    await clickWindow(ctx, { class: target.class });
    await layer(ctx, OVERLAY, true);
    const after = await readUntil(
      () => pictures(ctx),
      (now) => now.length > before.length,
    );
    // Omarchy announces the saved picture in a notification; let it slide in.
    await settle(ctx);
    await screenshot(ctx, "Omarchy says the screenshot was saved", "desktop");
    return { saved: after.length - before.length };
  },

  /**
   * The verdict is the file: how many pictures the folder holds, and whether
   * the newest is a PNG exactly the size Hyprland gives the focused window.
   */
  async saved(ctx: VerbContext) {
    const found = await pictures(ctx);
    const newest = found.at(-1);
    const window = await focusedWindow(ctx);
    const size =
      newest === undefined
        ? null
        : imageSize(
            await inDesktop(
              ctx,
              // The name is an argument of the script, never part of it.
              ["sh", "-c", 'file -b -- "$(xdg-user-dir PICTURES)/Screenshots/$1"', "size", newest],
              "screenshot-size",
            ),
          );
    return {
      pictures: found.length,
      png: size !== null,
      windowSized:
        size !== null && window !== null && size[0] === window.size[0] && size[1] === window.size[1],
    };
  },
};
