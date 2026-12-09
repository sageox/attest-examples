import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import {
  createAttestApp,
  defineExecutor,
  webExecutor,
  webSurface,
} from '@sageox/attest';
import { shuruProvider } from '@sageox/attest/backends/shuru';

import { FIXTURE_DIR, type HaUiAction } from './executors/ha-ui.js';
import { type InstanceRecord, instancePool } from './instance-pool.js';

// ---------------------------------------------------------------------------
// The system under test: disposable Home Assistant instances in three kinds
// of slot that scripts/ha.sh runs in Docker (see ha/compose.yaml for why three).
//
// This file is HOST-side code, loaded before every compile/verify/exec. It
// only reads what scripts/ha.sh recorded under .ha/<project>/, so compiling
// works with nothing running; exec needs `scripts/ha.sh up` first.
// ---------------------------------------------------------------------------

const project = process.env.HA_PROJECT ?? 'attest-example-homeassistant';
const stateDir = new URL(`../../.ha/${project}/`, import.meta.url);

function readJson<T>(name: string, dir: URL = stateDir): T | undefined {
  const file = new URL(name, dir);
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as T) : undefined;
}

const instance = readJson<InstanceRecord>('instance.json');
const owner = readJson<{ username: string; password: string }>('owner.json');
// Casey, the household member without admin rights, and the owner's read-only
// observation token; both written by scripts/ha.sh (ha-fixture.mjs household).
const member = readJson<{ username: string; password: string }>('member.json');
const observer = readJson<{ token: string }>('observer.json');
// The Home Assistant OS VM behind the `supervised` slot (scripts/haos.sh). Its
// own dir: `scripts/ha.sh down` deletes .ha/<project>/, and a container reset
// must not strand the VM's owner. One VM, never pooled.
const haosDir = new URL(`../../.ha/haos/${project}/`, import.meta.url);
const haos = readJson<{ ports: { supervised: number } }>('instance.json', haosDir);
const haosOwner = readJson<{ username: string; password: string }>('owner.json', haosDir);

// Inside the session microVM, localhost is the VM itself, so the browser must
// dial the HOST. A raw IPv4 needs no DNS from inside the VM. en0 first: on a
// Mac the first "external" interface is otherwise often a VM bridge or VPN
// tunnel the guest cannot route to. HA_HOST overrides (any name or address
// the VM can reach; HA serves the same app on every host header).
function hostAddress(): string {
  if (process.env.HA_HOST) return process.env.HA_HOST;
  const interfaces = networkInterfaces();
  const ordered = [...(interfaces.en0 ? [['en0', interfaces.en0] as const] : []), ...Object.entries(interfaces)];
  for (const [, addresses] of ordered) {
    const address = addresses?.find((entry) => entry.family === 'IPv4' && !entry.internal);
    if (address) return address.address;
  }
  return 'localhost';
}

// Files a scenario hands to a browser file chooser (ha-ui `attach`): every
// file directly in acceptance/fixtures/ ships, read-only, into each session at
// FIXTURE_DIR/<name>. Subfolders are not shipped: they hold what HA itself
// fetches (fixtures/blueprints/, served by scripts/ha.sh).
const fixturesDir = new URL('./acceptance/fixtures/', import.meta.url);
const fixtures = existsSync(fixturesDir)
  ? readdirSync(fixturesDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => ({ source: new URL(entry.name, fixturesDir), location: `${FIXTURE_DIR}/${entry.name}` }))
  : [];

const host = hostAddress();
const ports = instance?.ports ?? { fresh: 8123, onboarding: 8124, ready: 8125 };
// Widened: instance-pool.ts types only the ports it reads itself.
const sidecarPorts = instance?.ports as { mocks?: number; outside?: number } | undefined;
const urls = {
  HA_URL_FRESH: `http://${host}:${ports.fresh}`,
  HA_URL_ONBOARDING: `http://${host}:${ports.onboarding}`,
  HA_URL_READY: `http://${host}:${ports.ready}`,
  // The host port forwarded to port 8196 inside the classic `ready` (ha-ui
  // `origin` with a port; drivers/web/home.ts originAtPort).
  ...(instance?.ports.alt ? { HA_URL_READY_PORT_8196: `http://${host}:${instance.ports.alt}` } : {}),
  // Sidecars with a host port of their own (scripts/ha.sh), found the same
  // way: ha-ui `origin` { slot, port } reads HA_URL_<SLOT>_PORT_<port>, and
  // answers `forwarded: false` when it is missing, so drivers never derive a
  // host port. The mock-hardware page (ha/sidecars/mock_control.py) is the
  // project's, keyed on `fresh` (never pooled) and the port it listens on in
  // its container. The reverse proxy (ha/compose.yaml outside-proxy) is how
  // the classic `ready` is reached from outside the home: port 80, as a
  // router forwards it.
  ...(sidecarPorts?.mocks ? { HA_URL_FRESH_PORT_8080: `http://${host}:${sidecarPorts.mocks}` } : {}),
  ...(sidecarPorts?.outside ? { HA_URL_READY_PORT_80: `http://${host}:${sidecarPorts.outside}` } : {}),
  ...(haos ? { HA_URL_SUPERVISED: `http://${host}:${haos.ports.supervised}` } : {}),
};

const app = createAttestApp({
  project: {
    name: 'attest-example-homeassistant',
    acceptanceRoot: new URL('./acceptance/', import.meta.url),
    features: 'features/**/*.feature',
    businessActions: 'business-actions/**/*.md',
    verifications: 'verifications/**/*.md',
    compiledRoot: 'compiled',
  },
  compiler: {
    // ATTEST_EXCLUDE_TAGS adds exclusions per invocation. scripts/bdd.mjs sets
    // it to @restart and @finding for the parallel pass: a scenario that restarts Home
    // Assistant would knock every concurrent scenario on the shared `ready`
    // instance offline, so those run in their own one-at-a-time pass.
    excludedTags: [
      '@pending',
      '@wip',
      // @sidecar scenarios need the helper containers `scripts/ha.sh up` starts
      // beside Home Assistant (MQTT broker, mDNS and DHCP announcers, a port
      // forwarder). They run by default; ATTEST_EXCLUDE_SIDECARS=1 leaves them
      // out against an instance started without them.
      ...(process.env.ATTEST_EXCLUDE_SIDECARS ? ['@sidecar'] : []),
      ...(process.env.ATTEST_EXCLUDE_TAGS ? process.env.ATTEST_EXCLUDE_TAGS.split(',').map((tag) => tag.trim()).filter(Boolean) : []),
    ],
    phaseBuckets: { Given: 'fast', When: 'primary', Then: 'verification' },
    ambiguity: 'fail',
    requireFreshBeforeExpand: true,
    runSpecVersion: 2,
  },
  personas: 'personas.md',
  evidence: { runsRoot: '.attest/runs', cacheRoot: '.attest/cache' },
  session: {
    // Drivers pick a slot URL from env; baseUrl is the default slot.
    baseUrl: urls.HA_URL_READY,
    fixtures,
    // Shuru forwards only these named variables into the session, where only
    // executors can read them (executors/ha-ui.ts). The owner password rides
    // as env, not as a Shuru secret: secret substitution happens in TLS
    // requests to named hosts, and HA is plain HTTP. It is a per-run
    // credential for a disposable container; Attest masks session env values
    // in captured evidence, and ha-ui types it without returning it.
    env: {
      ...urls,
      ...(instance ? { HA_VERSION: instance.version } : {}),
      ...(owner ? { HA_OWNER_USERNAME: owner.username, HA_OWNER_PASSWORD: owner.password } : {}),
      ...(member ? { HA_MEMBER_USERNAME: member.username, HA_MEMBER_PASSWORD: member.password } : {}),
      ...(haosOwner ? { HA_SUPERVISED_USERNAME: haosOwner.username, HA_SUPERVISED_PASSWORD: haosOwner.password } : {}),
      // Read-only by construction: ha-ui's `observe` issues GETs to a fixed
      // path list with it, and nothing else reads it.
      ...(observer ? { HA_OBSERVER_TOKEN: observer.token } : {}),
    },
    // Plain-HTTP SUT: Shuru's per-host allowlist matches TLS SNI and cannot
    // admit http://<lan-ip>:8123. Allow-all is recorded in every run report
    // as network.unrestricted.
    allowAllHosts: true,
    secretNames: ['ANTHROPIC_API_KEY'],
  },
});

const web = app.registerSurface(webSurface);
app.registerDrivers({ surface: web, root: new URL('./acceptance/drivers/web/', import.meta.url) });

// The shipped scenarios are fully deterministic (no act/extract), so they
// spend no tokens. Attest still refuses a real-browser run whose web executor
// names no model, so one is declared for scenarios that later need
// act/extract; see README "LLM key".
app.registerExecutor(webExecutor, { model: 'anthropic/claude-sonnet-5' });

// Trusted input on HA's shadow-DOM controls; see executors/ha-ui.ts.
app.registerExecutor(
  defineExecutor({
    id: 'ha-ui',
    defaults: {},
    actions: Object.fromEntries(
      (['origin', 'press', 'type', 'paste', 'read', 'until', 'reload', 'observe'] as const).map((kind) => [
        kind,
        (): HaUiAction => ({ executor: 'ha-ui', kind, payload: {} }),
      ]),
    ),
    runtime: { module: './executors/ha-ui.js', exportName: 'createHaUiExecutor' },
  }),
);

const sessions = shuruProvider({
  secrets: { ANTHROPIC_API_KEY: { env: 'ANTHROPIC_API_KEY', hosts: ['api.anthropic.com'] } },
});
// Each scenario holds Home Assistant instances of its own while it runs (see
// instance-pool.ts): the session env above names the classic slots, and the
// pool swaps in the instance a scenario leased. Without an instance record
// (compile, verify) there is nothing to lease.
app.useSessionProvider(
  instance
    ? instancePool(sessions, { stateDir, host, instance, compiledRoot: new URL('./acceptance/compiled/', import.meta.url) })
    : sessions,
);

export default app;
