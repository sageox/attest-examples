// Ada's terminal: opened with Omarchy's own keybinding, driven by typing.
import type { VerbContext } from "@sageox/attest";
import {
  inDesktop,
  press,
  pressBind,
  readUntil,
  screenshot,
  settle,
  type,
  windows,
} from "./desk.js";

export const verbsMeta = {
  open: { title: "Open a terminal with its keybinding" },
  run: { title: "Run a command in the terminal" },
  fileSays: { title: "Read a file in Ada's home" },
};

export const verbs = {
  /**
   * Presses the "Terminal" bind and waits for one more window than before.
   * Which terminal Omarchy starts is its choice, so the step counts windows
   * instead of naming a window class.
   */
  async open(ctx: VerbContext) {
    const before = (await windows(ctx)).length;
    await pressBind(ctx, "Terminal");
    const after = await readUntil(
      () => windows(ctx),
      (open) => open.length > before,
    );
    // The prompt draws a moment after the window maps.
    await settle(ctx);
    await screenshot(ctx, "A terminal is open", "terminal");
    return { opened: after.length - before, windows: after.length };
  },

  /** Types the command at the prompt of the focused terminal and presses Enter. */
  async run(ctx: VerbContext, body: { command: string }) {
    await type(ctx, body.command);
    await press(ctx, "Enter");
    // Longer than the default: a command can take a moment to start printing.
    await settle(ctx, 500);
    const captured = await screenshot(ctx, `After running: ${body.command}`, "terminal");
    return { typed: body.command, captured };
  },

  /**
   * The verdict on a command Ada ran: what it left in a file, read from the
   * VM's disk. A shell writes the file a moment after Enter, so this reads
   * until the wanted text shows or a short deadline passes, and reports what
   * it saw last. A file that is not there yet reads as empty.
   */
  async fileSays(ctx: VerbContext, body: { file: string; text: string }) {
    const says = await readUntil(
      // The name is an argument of the script, never part of it.
      () => inDesktop(ctx, ["sh", "-c", 'cat -- "$HOME/$1" 2>/dev/null || true', "read", body.file], "read-file"),
      (text) => text === body.text,
    );
    return { says };
  },
};
