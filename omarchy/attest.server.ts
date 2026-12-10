import { cliExecutor, createAttestApp, defineSurface } from "@sageox/attest";
import { hyprlandExecutor } from "@sageox/attest/executors/hyprland";
import { vmPerSessionProvider } from "./vm-per-session-provider.js";

const app = createAttestApp({
  project: {
    name: "omarchy",
    acceptanceRoot: new URL("./acceptance/", import.meta.url),
    features: "features/**/*.feature",
    businessActions: "business-actions/**/*.md",
    verifications: "verifications/**/*.md",
    compiledRoot: "compiled",
  },
  compiler: {
    excludedTags: [],
    phaseBuckets: { Given: "fast", When: "primary", Then: "verification" },
    ambiguity: "fail",
    requireFreshBeforeExpand: true,
    runSpecVersion: 2,
  },
  personas: "personas.md",
  evidence: { runsRoot: ".attest/runs", cacheRoot: ".attest/cache" },
});

const desktop = app.registerSurface(defineSurface({ id: "desktop" }));
app.registerDrivers({
  surface: desktop,
  root: new URL("./acceptance/drivers/desktop/", import.meta.url),
});
// Built in (experimental), behind its own entry point. OMARCHY_PATH is
// Omarchy's, so the project adds it: `omarchy-shell -q` silently does nothing
// without it. The override replaces the whole list, hence the spread.
app.registerExecutor(hyprlandExecutor, {
  envPassthrough: [...hyprlandExecutor.defaults.envPassthrough, "OMARCHY_PATH"],
});
// Built in: reads Omarchy's own state (`omarchy-theme-current`) and the theme
// picker's selection, through the session's route into its VM.
app.registerExecutor(cliExecutor);
// Attest runs on the host; each session gets its own throwaway Omarchy VM
// (see vm-per-session-provider.ts).
app.useSessionProvider(vmPerSessionProvider());

export default app;
