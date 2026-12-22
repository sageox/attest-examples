import { existsSync, readFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { createAttestApp, restApiExecutor, webExecutor, webSurface } from "@sageox/attest";
import { shuruProvider } from "@sageox/attest/backends/shuru";

// HOST-side, loaded before every compile and exec. It only reads the record
// `npm run up` wrote, so compiling works with nothing running.

type FixtureRecord = { ports: { gate: number } };

const record = new URL("./.temporal/run/fixture.json", import.meta.url);
const fixture: FixtureRecord | undefined = existsSync(record)
  ? (JSON.parse(readFileSync(record, "utf8")) as FixtureRecord)
  : undefined;

// Inside the session microVM, localhost is the VM itself, so the browser
// dials this machine at an address the VM can route to. en0 first: on a Mac
// the first "external" interface is often a VM bridge or a VPN tunnel.
function hostAddress(): string {
  if (process.env.TEMPORAL_UI_HOST) return process.env.TEMPORAL_UI_HOST;
  const interfaces = networkInterfaces();
  const ordered = [...(interfaces.en0 ? [["en0", interfaces.en0] as const] : []), ...Object.entries(interfaces)];
  for (const [, addresses] of ordered) {
    const address = addresses?.find((entry) => entry.family === "IPv4" && !entry.internal);
    if (address) return address.address;
  }
  return "localhost";
}

const gate = `http://${hostAddress()}:${fixture?.ports.gate ?? 14280}`;

const app = createAttestApp({
  project: {
    name: "temporal-ui",
    acceptanceRoot: new URL("./acceptance/", import.meta.url),
    features: "features/**/*.feature",
    businessActions: "business-actions/**/*.md",
    verifications: "verifications/**/*.md",
    compiledRoot: "compiled",
  },
  compiler: {
    excludedTags: ["@pending", "@wip"],
    phaseBuckets: { Given: "fast", When: "primary", Then: "verification" },
    ambiguity: "fail",
    requireFreshBeforeExpand: true,
    runSpecVersion: 2,
  },
  personas: "personas.md",
  evidence: { runsRoot: ".attest/runs", cacheRoot: ".attest/cache" },
  session: {
    // The gate (fixture/gate.mjs): the Temporal Web UI, and the fixture's
    // control routes under /__attest/.
    baseUrl: gate,
    // A plain-HTTP fixture on a LAN address: Shuru's per-host allowlist
    // matches TLS SNI and cannot admit it. Allow-all is recorded in every
    // run report.
    allowAllHosts: true,
  },
});

const web = app.registerSurface(webSurface);
app.registerDrivers({ surface: web, root: new URL("./acceptance/drivers/web/", import.meta.url) });

// Every step is a deterministic browser action or a DOM read: no model calls.
// Desktop, 1920x960: a maximized browser on a 1080p screen, the size most
// visitors use. Undeclared, the browser opens at Stagehand's 1288x711, where the
// Web UI (built for wide screens) shows few rows and looks zoomed in.
app.registerExecutor(webExecutor, { browser: { device: "desktop" } });
// The fixture's control routes: a namespace per scenario, seeding, what Temporal holds.
app.registerExecutor(restApiExecutor, { baseUrl: gate });
// The session image: Attest's own attest-base unless ATTEST_CHECKPOINT names
// another build of it, such as one kept beside an older attest-base that
// other projects on this machine still use.
app.useSessionProvider(shuruProvider({ checkpoint: process.env.ATTEST_CHECKPOINT || undefined }));

export default app;
