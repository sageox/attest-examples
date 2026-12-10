// The theme driver's own decisions against a scripted Omarchy: which theme it
// lands on when names overlap, and that it applies nothing it was not asked
// for. Omarchy, Hyprland and the keyboard are out of scope (the VM run covers
// them). Fake timers: the driver's read-back deadline must not cost real time.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VerbContext } from "@sageox/attest";
import { verbs } from "./acceptance/drivers/desktop/theme.js";

type Action = { executor: string; kind: string; payload: Record<string, unknown> };
type Outcome = { status: "completed"; raw: unknown };

// Omarchy's picker lists theme ids in path order and labels them title-cased.
const label = (id: string) => id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * The Omarchy picker's selection rules: a substring filter on id or label,
 * the current selection kept while it matches (else the first match), Right
 * wrapping over matches, Escape clearing the filter before closing.
 */
function scriptedOmarchy(themes: string[], current: string) {
  const omarchy = { current, pickerOpen: false, filter: "", selected: current, lastMenuText: "" };
  const matches = () =>
    themes.filter((id) =>
      [id, label(id)].some((name) => name.toLowerCase().includes(omarchy.filter.toLowerCase())),
    );
  const reselect = () => {
    if (!matches().includes(omarchy.selected)) omarchy.selected = matches()[0] ?? omarchy.selected;
  };
  const shown = () =>
    matches().includes(omarchy.selected) ? label(omarchy.selected) : "No matches";

  function act(action: Action): unknown {
    const p = action.payload;
    if (action.kind === "type" && omarchy.pickerOpen) {
      omarchy.filter += String(p.text);
      reselect();
    } else if (action.kind === "type") {
      omarchy.lastMenuText = String(p.text);
    } else if (action.kind === "press" && p.keys === "Enter" && omarchy.pickerOpen) {
      if (shown() !== "No matches") omarchy.current = omarchy.selected;
      omarchy.pickerOpen = false;
    } else if (action.kind === "press" && p.keys === "Enter" && omarchy.lastMenuText === "Theme") {
      Object.assign(omarchy, { pickerOpen: true, filter: "", selected: omarchy.current });
    } else if (action.kind === "press" && p.keys === "Right") {
      const m = matches();
      omarchy.selected = m[(m.indexOf(omarchy.selected) + 1) % m.length] ?? omarchy.selected;
    } else if (action.kind === "press" && p.keys === "Escape") {
      if (omarchy.filter) omarchy.filter = "";
      else omarchy.pickerOpen = false;
    } else if (action.kind === "run") {
      // `sh -c <script> in-desktop <argv...>`: the command Omarchy is asked.
      const [command] = (p.args as string[]).slice(3);
      if (p.command !== "sh" || !["omarchy-shell", "omarchy-theme-current"].includes(command ?? ""))
        return { exitCode: 127, stdout: "", stderr: `${command}: not found` };
      const answer = command === "omarchy-shell" ? shown() : label(omarchy.current);
      return { exitCode: 0, stdout: `${answer}\n`, stderr: "" };
    } else if (action.kind === "state") {
      const layers = omarchy.pickerOpen ? [{ namespace: "omarchy-image-selector" }] : [];
      return { clients: [], layers };
    } else if (action.kind === "screenshot") {
      return { captured: true };
    }
    return {};
  }

  const ctx = {
    async dispatch(action: Action): Promise<Outcome> {
      return { status: "completed", raw: act(action) };
    },
  } as unknown as VerbContext;
  return { ctx, omarchy };
}

const THEMES = ["catppuccin-latte", "catppuccin", "nord", "tokyo-night"];

async function settled<T>(running: Promise<T>): Promise<T> {
  await vi.runAllTimersAsync();
  return running;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("theme driver: pickFromMenu", () => {
  it("appliesTheExactNameWhenAnotherThemeAlsoContainsIt", async () => {
    const { ctx, omarchy } = scriptedOmarchy(THEMES, "tokyo-night");
    const result = await settled(verbs.pickFromMenu(ctx, { theme: "Catppuccin" }));
    expect(result).toEqual({ selected: "Catppuccin", offered: ["Catppuccin Latte", "Catppuccin"] });
    expect(omarchy).toMatchObject({ current: "catppuccin", pickerOpen: false });
  });

  it("appliesNothingAndClosesThePickerWhenNoThemeHasThatName", async () => {
    const { ctx, omarchy } = scriptedOmarchy(THEMES, "tokyo-night");
    const result = await settled(verbs.pickFromMenu(ctx, { theme: "Catppuccin Mocha" }));
    expect(result).toEqual({ selected: null, offered: ["No matches"] });
    expect(omarchy).toMatchObject({ current: "tokyo-night", pickerOpen: false });
  });

  it("stopsAfterOneLapWhenTheNameOnlyAppearsInsideLongerNames", async () => {
    const { ctx, omarchy } = scriptedOmarchy(THEMES, "tokyo-night");
    const result = await settled(verbs.pickFromMenu(ctx, { theme: "Catppuc" }));
    expect(result).toEqual({ selected: null, offered: ["Catppuccin Latte", "Catppuccin"] });
    expect(omarchy).toMatchObject({ current: "tokyo-night", pickerOpen: false });
  });

  it("appliesTheOnlyMatchWithoutPressingPastIt", async () => {
    const { ctx, omarchy } = scriptedOmarchy(THEMES, "tokyo-night");
    const result = await settled(verbs.pickFromMenu(ctx, { theme: "Nord" }));
    expect(result).toEqual({ selected: "Nord", offered: ["Nord"] });
    expect(omarchy.current).toBe("nord");
  });
});

describe("theme driver: current", () => {
  it("reportsTheThemeOmarchyNamesWhenItIsNotTheOneExpected", async () => {
    const { ctx } = scriptedOmarchy(THEMES, "nord");
    const result = await settled(verbs.current(ctx, { theme: "Catppuccin" }));
    expect(result).toEqual({
      current: "Nord",
      menuOpen: false,
      pickerOpen: false,
      windows: 0,
      captured: true,
    });
  });
});
