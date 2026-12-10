// Omarchy's notifications: the cards at the top right, the keybindings that
// dismiss them, and the history that puts the last few back on screen. How
// many cards are on screen is asked of the notification service over the
// shell's IPC (`omarchy-shell notifications count`), never read off pixels.
import type { VerbContext } from "@sageox/attest";
import { act, inDesktop, pressBind, readUntil, screenshot, settle } from "./desk.js";

// What Ada is told about, as an app would send it.
const NEWS = [
  ["Backup finished", "All your files are safe"],
  ["Battery charged", "You can unplug the charger"],
] as const;

const showing = async (ctx: VerbContext) =>
  Number(await inDesktop(ctx, ["omarchy-shell", "notifications", "count"], "notifications"));

// Omarchy keeps a card on screen for a few seconds at least, whatever the
// sender asks; 15 s is well past that on a loaded VM.
const GONE_WITHIN_MS = 15_000;

export const verbsMeta = {
  arrive: { title: "Receive two notifications" },
  dismiss: { title: "Dismiss notifications with a keybinding" },
  openHistory: { title: "Open the notification history" },
  showing: { title: "Count the notifications on screen" },
};

export const verbs = {
  /**
   * Two apps notify Ada. With `stay` the cards remain on screen for the
   * scenario; without it the step waits for them to time out, which is how a
   * notification gets into the history.
   */
  async arrive(ctx: VerbContext, body: { stay: boolean }) {
    const before = await showing(ctx);
    for (const [summary, text] of NEWS)
      await act(
        ctx,
        {
          executor: "hyprland",
          kind: "exec",
          payload: { command: `notify-send ${body.stay ? "-t 120000 " : ""}'${summary}' '${text}'` },
        },
        "send a notification",
      );
    const arrived = await readUntil(() => showing(ctx), (now) => now === before + NEWS.length);
    await settle(ctx);
    await screenshot(ctx, "Two notifications arrive", "notifications");
    if (body.stay) return { arrived: arrived - before, showing: arrived };
    const left = await readUntil(() => showing(ctx), (now) => now === 0, GONE_WITHIN_MS);
    await settle(ctx);
    await screenshot(ctx, "The notifications have timed out", "desktop");
    return { arrived: arrived - before, showing: left };
  },

  /** Presses "Dismiss last notification" or "Dismiss all notifications" and waits for the count to change. */
  async dismiss(ctx: VerbContext, body: { which: string }) {
    const before = await showing(ctx);
    await pressBind(ctx, `Dismiss ${body.which}`);
    const after = await readUntil(() => showing(ctx), (now) => now !== before);
    // A dismissed card slides away.
    await settle(ctx, 500);
    return { dismissed: before - after };
  },

  /**
   * Presses "Open notification history", which puts the last few
   * notifications back on screen. No count to wait for: how many cards a
   * press adds is the Then step's question.
   */
  async openHistory(ctx: VerbContext) {
    const before = await showing(ctx);
    await pressBind(ctx, "Open notification history");
    const after = await readUntil(() => showing(ctx), (now) => now !== before);
    await settle(ctx, 500);
    await screenshot(ctx, `${after} notification(s) after opening the history`, "notifications");
    return { added: after - before };
  },

  /** A string, since a step's "2" arrives as text. */
  async showing(ctx: VerbContext) {
    const count = await showing(ctx);
    const captured = await screenshot(ctx, `${count} notification(s) on screen`, "notifications");
    return { showing: String(count), captured };
  },
};
