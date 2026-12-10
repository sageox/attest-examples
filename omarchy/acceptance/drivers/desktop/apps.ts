// Omarchy's own graphical apps, as the windows Ada works with: Files, Write
// and the Calculator, each opened with its keybinding. Also a note in Write
// (what a picker inserted is read back from the saved file) and a sum in the
// Calculator (its answer is read back from the clipboard).
import type { VerbContext } from "@sageox/attest";
import {
  type Win,
  act,
  focusedWindow,
  inDesktop,
  press,
  pressBind,
  readUntil,
  screenshot,
  settle,
  type,
  windows,
} from "./desk.js";

/** The bind that opens each app, by its description, and the class of the app's window. */
const APPS: Record<string, { bind: string; class: string }> = {
  Files: { bind: "File manager", class: "folio" },
  Write: { bind: "Omawrite", class: "omawrite" },
  Calculator: { bind: "Calculator", class: "omacalc" },
};

// Write marks unsaved changes with this in front of its window title.
const UNSAVED = "* ";

const noteWindow = async (ctx: VerbContext): Promise<Win | null> =>
  (await windows(ctx)).find((w) => w.class === "omawrite") ?? null;

/**
 * Waits for Write to mark the note changed, then saves it with Ctrl+S and
 * waits for the mark to go. False when the note never changed: nothing
 * reached it, and nothing is saved.
 */
export async function saveNote(ctx: VerbContext): Promise<boolean> {
  const changed = await readUntil(
    () => noteWindow(ctx),
    (note) => note?.title.startsWith(UNSAVED) === true,
  );
  if (changed?.title.startsWith(UNSAVED) !== true) return false;
  await press(ctx, "Ctrl+S");
  const saved = await readUntil(
    () => noteWindow(ctx),
    (note) => note !== null && !note.title.startsWith(UNSAVED),
  );
  return saved !== null && !saved.title.startsWith(UNSAVED);
}

/** The clipboard's text, or null when it offers none (`wl-paste` then fails). */
const clipboardText = (ctx: VerbContext) =>
  inDesktop(ctx, ["wl-paste", "--no-newline", "--type", "text"], "clipboard").catch(() => null);

// Prints the note between brackets, so its own whitespace survives a read
// that trims its output. A file that is not there prints "[]".
export const READ_NOTE = 'printf "["; cat -- "$HOME/$1" 2>/dev/null; printf "]"';

export const verbsMeta = {
  open: { title: "Open an app with its keybinding" },
  openNote: { title: "Open a note in Write" },
  write: { title: "Type into the note" },
  noteSays: { title: "Read the saved note" },
  calculate: { title: "Work out a sum in the Calculator" },
  answer: { title: "Read the Calculator's answer" },
};

export const verbs = {
  /**
   * Presses the app's bind and waits for one more window of the app's class.
   * Reports how many opened, how many windows there are now, and whether the
   * new one is tiled or floating (the Calculator floats).
   */
  async open(ctx: VerbContext, body: { app: string }) {
    const app = APPS[body.app];
    if (app === undefined)
      throw new Error(`no keybinding known for "${body.app}"; known: ${Object.keys(APPS).join(", ")}`);
    const ofApp = async () => (await windows(ctx)).filter((w) => w.class === app.class);
    const before = (await ofApp()).length;
    await pressBind(ctx, app.bind);
    const after = await readUntil(ofApp, (open) => open.length > before);
    // The app draws its content a moment after its window maps.
    await settle(ctx, 500);
    await screenshot(ctx, `${body.app} is open`, "app-open");
    const focused = await focusedWindow(ctx);
    return {
      opened: after.length - before,
      windows: (await windows(ctx)).length,
      focused: focused?.class === app.class,
      placed: focused?.floating ? "floating" : "tiled",
    };
  },

  /**
   * Starts Write on a file in Ada's home, so that Ctrl+S saves without asking
   * where. The file need not exist. Write names the file in its window title.
   */
  async openNote(ctx: VerbContext, body: { file: string }) {
    await act(
      ctx,
      { executor: "hyprland", kind: "exec", payload: { command: `omawrite '${body.file.replace(/'/g, "'\\''")}'` } },
      "start Write on the note",
    );
    const name = body.file.split("/").at(-1) ?? body.file;
    const note = await readUntil(
      () => noteWindow(ctx),
      (open) => open?.title.startsWith(name) === true,
    );
    await settle(ctx, 500);
    await screenshot(ctx, `The note ${name} in Write`, "note");
    return { opened: note?.title.startsWith(name) === true, windows: (await windows(ctx)).length };
  },

  /** Types into the note, which must have the focus, and saves it. */
  async write(ctx: VerbContext, body: { text: string }) {
    if ((await focusedWindow(ctx))?.class !== "omawrite")
      throw new Error("Write does not have the focus, so the text would go elsewhere");
    await type(ctx, body.text);
    const saved = await saveNote(ctx);
    await settle(ctx);
    await screenshot(ctx, `The note after typing "${body.text}"`, "note");
    return { saved };
  },

  /**
   * The verdict on what reached the note: the file Write saved, read from the
   * VM's disk. A file that is not there reads as empty. The text is compared
   * whole, indentation and trailing spaces included; only the one newline an
   * editor ends a file with is left out.
   */
  async noteSays(ctx: VerbContext, body: { file: string; text: string }) {
    const says = await readUntil(
      async () =>
        // The name is an argument of the script, never part of it.
        (await inDesktop(ctx, ["sh", "-c", READ_NOTE, "read", body.file], "read-note"))
          .slice(1, -1)
          .replace(/\n$/, ""),
      (text) => text === body.text,
    );
    const captured = await screenshot(ctx, "Ada's note", "note");
    return { says, captured };
  },

  /**
   * Types the sum into the Calculator, presses Enter for the answer and
   * Ctrl+C, which copies the answer: the display itself cannot be read, the
   * clipboard can.
   */
  async calculate(ctx: VerbContext, body: { sum: string }) {
    if ((await focusedWindow(ctx))?.class !== "omacalc")
      throw new Error("the Calculator does not have the focus, so the sum would go elsewhere");
    await type(ctx, body.sum);
    await press(ctx, "Enter");
    await settle(ctx);
    await screenshot(ctx, `The Calculator after ${body.sum}`, "calculator");
    await press(ctx, "Ctrl+C");
    const copied = await readUntil(
      () => clipboardText(ctx),
      (text) => text !== null,
    );
    return { copied: copied !== null };
  },

  /** The answer Ada copied, with a picture of the Calculator showing it. */
  async answer(ctx: VerbContext) {
    const answer = await clipboardText(ctx);
    const captured = await screenshot(ctx, `The Calculator answers ${answer ?? "nothing"}`, "calculator");
    return { answer, captured };
  },
};
