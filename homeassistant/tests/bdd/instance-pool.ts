import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Diagnostic, ProvisionedSession, SessionProvider, SessionSpec } from '@sageox/attest';

// HOST-side. Gives every scenario a Home Assistant of its own while it runs.
//
// Scenarios run concurrently (Attest's session cap), and on one shared
// instance they collide: two of them change the same demo light, or two try
// to onboard the one never-set-up instance. `scripts/ha.sh up` therefore
// starts a pool of each kind (instance.json `pool`), and this wraps the
// session provider so each scenario LEASES one instance of the kinds it uses
// for its whole life: its sessions get that instance's URL and credentials as
// session env (HA_URL_READY, HA_OWNER_*, ..., HA_URL_ONBOARDING), which is all
// the ha-ui executor reads. Nothing in a driver or a step changes.
//
//   ready       never used by two scenarios at once; handed back as is
//   onboarding  handed out only while never set up; one a scenario used is
//               recycled (`scripts/ha.sh recycle`) before anyone gets it again
//
// The lease is keyed on the scenario, not the session, so a scenario with two
// personas (Jordan and Casey) shares one instance. Which kinds a scenario uses
// is read from its compiled plan: every fixture Given calls `home.use`.

export interface PoolInstance {
  service: string;
  port: number;
  /** State dir relative to .ha/<project>/ ("" for the classic instance). */
  state: string;
}

export interface InstanceRecord {
  version: string;
  ports: { fresh: number; onboarding: number; ready: number; alt?: number };
  pool?: { onboarding: PoolInstance[]; ready: PoolInstance[] };
}

interface Options {
  /** .ha/<project>/ */
  stateDir: URL;
  /** The address the session VM dials for the host. */
  host: string;
  instance: InstanceRecord;
  /** tests/bdd/acceptance/compiled/ */
  compiledRoot: URL;
}

type Kind = 'onboarding' | 'ready';

interface Lease {
  ready: PoolInstance | null;
  onboarding: PoolInstance | null;
  env: Record<string, string>;
  /** Session env names this lease removes. */
  unset: string[];
}

// How long a scenario waits for an instance before failing as infrastructure.
// A recycle is a container boot (30-90 s on a loaded host); ten minutes covers
// a queue of onboarding scenarios on two instances without hiding a pool that
// never frees up.
const LEASE_WAIT_MS = 10 * 60_000;
const LEASE_POLL_MS = 1_000;
// A host-side probe of a local container: an answer takes milliseconds, so a
// slow one is a container still booting.
const PROBE_TIMEOUT_MS = 3_000;
const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, 'utf8')) as T;
}

/**
 * What an onboarding instance's own API says: `fresh` (never set up),
 * `onboarded` (someone set it up: HA answers 401 once onboarding finishes while
 * it runs, and 404 when it started already set up, e.g. after a restore), or
 * `unreachable` (booting, restarting, or being recycled right now). Only
 * `onboarded` is a reason to recycle: anything else may be a recycle that
 * another `attest exec` (the previous pass) started and is still running.
 */
async function onboardingState(port: number): Promise<'fresh' | 'onboarded' | 'unreachable'> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/onboarding`, { signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
    if (response.status === 401 || response.status === 404) return 'onboarded';
    if (response.status !== 200) return 'unreachable';
    const steps = (await response.json()) as { step: string; done: boolean }[];
    if (!Array.isArray(steps)) return 'unreachable';
    return steps.some((step) => step.step === 'user' && !step.done) ? 'fresh' : 'onboarded';
  } catch {
    return 'unreachable';
  }
}

/** Which instance kinds each scenario (by name) uses, read from the compiled plans. */
function kindsByScenario(compiledRoot: URL): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.plan.json')) {
        const plan = readJson<{ scenarios: { name: string; steps: { spec?: { operations?: { call?: { module?: string; verb?: string }; body?: { slot?: unknown } }[] } }[] }[] }>(path);
        for (const scenario of plan.scenarios) {
          const slots = found.get(scenario.name) ?? new Set<string>();
          for (const step of scenario.steps) {
            for (const operation of step.spec?.operations ?? []) {
              if (operation.call?.module === 'home' && operation.call.verb === 'use' && typeof operation.body?.slot === 'string') slots.add(operation.body.slot);
            }
          }
          found.set(scenario.name, slots);
        }
      }
    }
  };
  const root = fileURLToPath(compiledRoot);
  if (existsSync(root)) walk(root);
  return found;
}

export function instancePool(inner: SessionProvider, options: Options): SessionProvider {
  const stateDir = fileURLToPath(options.stateDir);
  const pool = options.instance.pool ?? {
    // An instance record from before pools: the three classic slots only.
    onboarding: [{ service: 'onboarding', port: options.instance.ports.onboarding, state: '' }],
    ready: [{ service: 'ready', port: options.instance.ports.ready, state: '' }],
  };
  const busy = new Set<string>();
  const recycling = new Map<string, Promise<void>>();
  const leases = new Map<string, { lease: Promise<Lease>; refs: number }>();
  let kinds: Map<string, Set<string>> | null = null;

  // Classic single instances: nothing to hand out, so behave exactly as before.
  const pooled = pool.onboarding.length > 1 || pool.ready.length > 1;

  function kindsFor(scenarioName: string | undefined): Set<Kind> {
    // Read once, at the first session: compile runs before exec loads this.
    kinds ??= kindsByScenario(options.compiledRoot);
    const slots = scenarioName ? kinds.get(scenarioName) : undefined;
    const wanted = new Set<Kind>();
    if (slots?.has('onboarding')) wanted.add('onboarding');
    // `ready` unless the scenario names only the other slots: a verb may also
    // pick `ready` itself (login.ts does), and an unknown scenario is safest
    // kept off everyone else's instance.
    // A scenario on the HA OS VM alone (`supervised`) holds no container.
    if (!slots || slots.has('ready') || ![...slots].some((slot) => slot === 'fresh' || slot === 'onboarding' || slot === 'supervised')) wanted.add('ready');
    return wanted;
  }

  function readyEnv(instance: PoolInstance): Record<string, string> {
    const dir = join(stateDir, instance.state);
    const owner = readJson<{ username: string; password: string }>(join(dir, 'owner.json'));
    const member = readJson<{ username: string; password: string }>(join(dir, 'member.json'));
    const observer = readJson<{ token: string }>(join(dir, 'observer.json'));
    return {
      HA_URL_READY: `http://${options.host}:${instance.port}`,
      HA_OWNER_USERNAME: owner.username,
      HA_OWNER_PASSWORD: owner.password,
      HA_MEMBER_USERNAME: member.username,
      HA_MEMBER_PASSWORD: member.password,
      HA_OBSERVER_TOKEN: observer.token,
    };
  }

  /** The first instance of `kind` nobody holds (and, for onboarding, never set up); waits for one. */
  async function take(kind: Kind, label: string): Promise<PoolInstance> {
    const deadline = Date.now() + LEASE_WAIT_MS;
    while (Date.now() < deadline) {
      for (const instance of pool[kind]) {
        if (busy.has(instance.service) || recycling.has(instance.service)) continue;
        // Claimed before the probe's await, so two sessions never both win it.
        busy.add(instance.service);
        const state = kind === 'ready' ? 'fresh' : await onboardingState(instance.port);
        if (state === 'fresh') return instance;
        busy.delete(instance.service);
        // Set up by a scenario in an earlier run or pass: replace it.
        if (state === 'onboarded') recycle(instance);
      }
      await sleep(LEASE_POLL_MS);
    }
    const state = pool[kind].map((i) => `${i.service}:${busy.has(i.service) ? 'in use' : recycling.has(i.service) ? 'recycling' : 'not ready'}`).join(', ');
    throw new Error(`no ${kind} Home Assistant came free for "${label}" within ${LEASE_WAIT_MS / 60_000} min (${state}); raise HA_${kind.toUpperCase()}_INSTANCES and run scripts/ha.sh up`);
  }

  /** `scripts/ha.sh recycle <service>` in the background; the instance is skipped until it finishes. */
  function recycle(instance: PoolInstance): void {
    if (recycling.has(instance.service)) return;
    const logFile = join(stateDir, `recycle-${instance.service}.log`);
    mkdirSync(stateDir, { recursive: true });
    const done = new Promise<void>((resolve) => {
      // Full runs reset/delete the pool at pass boundaries. Let the process
      // wait for any last recycle so it cannot recreate a deleted container.
      const background = !process.env.ATTEST_EXAMPLE_INVOCATION;
      const child = spawn(join(REPO_ROOT, 'scripts/ha.sh'), ['recycle', instance.service], {
        cwd: REPO_ROOT,
        env: process.env,
        detached: background,
        stdio: ['ignore', openSync(logFile, 'a'), openSync(logFile, 'a')],
      });
      child.on('error', () => resolve());
      child.on('exit', () => resolve());
      if (background) child.unref();
    });
    recycling.set(instance.service, done.finally(() => recycling.delete(instance.service)));
  }

  async function acquire(spec: SessionSpec): Promise<Lease> {
    const wanted = kindsFor(spec.scenarioName);
    const label = spec.scenarioName ?? spec.sessionId;
    const ready = wanted.has('ready') && pool.ready.length > 1 ? await take('ready', label) : null;
    try {
      const onboarding = wanted.has('onboarding') ? await take('onboarding', label) : null;
      return {
        ready,
        onboarding,
        // Only the classic `ready` has a port forwarded to its 8196 (the port
        // scenario is @restart, so it always holds that one).
        unset: ready && ready.service !== 'ready' ? ['HA_URL_READY_PORT_8196'] : [],
        env: {
          ...(ready ? readyEnv(ready) : {}),
          ...(onboarding ? { HA_URL_ONBOARDING: `http://${options.host}:${onboarding.port}` } : {}),
        },
      };
    } catch (error) {
      if (ready) busy.delete(ready.service);
      throw error;
    }
  }

  async function release(lease: Lease): Promise<void> {
    if (lease.ready) busy.delete(lease.ready.service);
    if (lease.onboarding) {
      const instance = lease.onboarding;
      // Still never set up (the scenario failed before onboarding): reusable.
      // Restarting (a restore restarts HA): `take` recycles it once it answers.
      if ((await onboardingState(instance.port)) === 'onboarded') recycle(instance);
      busy.delete(instance.service);
    }
  }

  function describe(lease: Lease): Diagnostic {
    const held = [lease.ready, lease.onboarding].filter((i): i is PoolInstance => i !== null).map((i) => `${i.service} (host port ${i.port})`);
    return {
      severity: 'info',
      code: 'ha.instance-lease',
      message: `Home Assistant instances held by this scenario: ${held.length ? held.join(', ') : 'the shared classic slots'}`,
    };
  }

  if (!pooled) return inner;

  return {
    ...(inner.name !== undefined ? { name: inner.name } : {}),
    ...(inner.capabilities !== undefined ? { capabilities: inner.capabilities } : {}),
    ...(inner.cleanup ? { cleanup: () => inner.cleanup!() } : {}),
    async provision(spec: SessionSpec): Promise<ProvisionedSession> {
      // One lease per scenario: its personas' sessions arrive together.
      const key = spec.scenarioInstanceId ?? spec.sessionId;
      let entry = leases.get(key);
      if (!entry) {
        entry = { lease: acquire(spec), refs: 0 };
        leases.set(key, entry);
      }
      entry.refs += 1;
      let returned = false;
      const letGo = async () => {
        if (returned) return;
        returned = true;
        const current = leases.get(key);
        if (!current) return;
        current.refs -= 1;
        if (current.refs > 0) return;
        leases.delete(key);
        await current.lease.then(release, () => undefined);
      };
      let lease: Lease;
      try {
        lease = await entry.lease;
      } catch (error) {
        await letGo();
        throw error;
      }
      const env: Record<string, string> = { ...(spec.env ?? {}), ...lease.env };
      for (const name of lease.unset) delete env[name];
      let provisioned: ProvisionedSession;
      try {
        // The session browser treats only `baseUrl`'s origin as a secure
        // context (Attest's Shuru launch flag for a plain-HTTP app), which
        // decides whether downloads land, the clipboard works, and more. The
        // classic `ready` always had it; a leased one must too, or the same
        // scenario behaves differently depending on which instance it got.
        const baseUrl = lease.ready ? lease.env.HA_URL_READY : spec.baseUrl;
        provisioned = await inner.provision({ ...spec, baseUrl, env });
      } catch (error) {
        await letGo();
        throw error;
      }
      return {
        ...provisioned,
        diagnostics: [...(provisioned.diagnostics ?? []), describe(lease)],
        async teardown() {
          try {
            await provisioned.teardown();
          } finally {
            await letGo();
          }
        },
      };
    },
  };
}
