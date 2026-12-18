import type { VerbContext } from "@sageox/attest";
import { inDesktop, pressBind, readUntil, screenshot, settle, windows } from "./desk.js";

const CONSOLE = "special:qconsole";

async function visible(ctx: VerbContext) {
  const monitors = JSON.parse(await inDesktop(ctx, ["hyprctl", "-j", "monitors"], "monitors")) as
    { specialWorkspace: { name: string } }[];
  return monitors.some((m) => m.specialWorkspace.name === CONSOLE);
}

async function windowRatio(ctx: VerbContext) {
  const option = await inDesktop(ctx, ["hyprctl", "-j", "getoption", "layout:single_window_aspect_ratio"], "window-ratio");
  const { vec2 } = JSON.parse(option) as { vec2: number[] };
  return vec2.join(":");
}

async function toggle(ctx: VerbContext, show: boolean) {
  await pressBind(ctx, "Toggle Quake console");
  const shown = await readUntil(() => visible(ctx), (open) => open === show);
  await settle(ctx);
  return { shown };
}

export const verbsMeta = {
  moveFiles: { title: "Move Files to the Quake console" },
  open: { title: "Open the Quake console" },
  hide: { title: "Hide the Quake console" },
  square: { title: "Turn on the square single-window layout" },
  measure: { title: "Measure the Quake console panel" },
};

export const verbs = {
  async moveFiles(ctx: VerbContext) {
    const ratio = await windowRatio(ctx);
    await pressBind(ctx, "Move window to Quake console");
    const moved = await readUntil(
      async () => (await windows(ctx)).some((w) => w.class === "folio" && w.workspace === CONSOLE),
      (there) => there,
    );
    return { moved, ratio };
  },

  open: (ctx: VerbContext) => toggle(ctx, true),
  hide: (ctx: VerbContext) => toggle(ctx, false),

  async square(ctx: VerbContext) {
    await pressBind(ctx, "Toggle single-window square aspect");
    const ratio = await readUntil(() => windowRatio(ctx), (value) => value === "1:1");
    await settle(ctx);
    await screenshot(ctx, "Square single-window layout enabled", "desktop");
    return { ratio };
  },

  // With just one tile its bounds are the panel's bounds. A hidden console
  // still has a mapped window, so the window list alone cannot prove it is open.
  async measure(ctx: VerbContext) {
    const tiles = (await windows(ctx)).filter((w) => w.workspace === CONSOLE && !w.floating);
    const files = tiles.length === 1 && tiles[0].class === "folio" && await visible(ctx);
    if (!files) return { files, ratio: null, captured: false };
    const [width, height] = tiles[0].size;
    const ratio = height > 0 ? `${width / height}:1` : null;
    const captured = await screenshot(ctx, `Quake console at ${width} × ${height} (${ratio})`, "quake-console");
    return { files, width, height, ratio, captured };
  },
};
