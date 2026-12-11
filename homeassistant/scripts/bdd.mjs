#!/usr/bin/env node
// Run the BDD suite in three passes, then print every run id.
//
//   node scripts/bdd.mjs [<feature>|<glob>|<dir>]... [--tag <t>]... [--scenario <name>]... [exec flags]
//
// The parallel pass runs 4 scenarios at once; --sessions <n> or BDD_SESSIONS=<n>
// changes that. The restart pass always runs one.
//
// Why three passes: a scenario tagged @restart restarts Home Assistant, which
// takes the shared `ready` instance offline for every scenario running beside
// it. Attest runs scenarios concurrently and has no per-scenario exclusivity,
// so @restart scenarios get their own pass with one session at a time.
// A scenario tagged @finding replays a failure a run of this suite observed
// on the pinned Home Assistant release (the comment above the scenario says
// what was seen): it is expected to fail, and it may stop halfway with a
// global setting changed, so it runs last, alone, where it cannot disturb
// anything after it.
//
//   1. parallel  compile excluding @restart and @finding, exec as asked
//   2. restart   compile excluding @finding, exec only @restart, --sessions 1
//   3. findings  compile everything, exec only @finding, --sessions 1
//
// Selectors apply to every pass. Each pass narrows them to what it can run,
// read from its own compiled plans: Attest refuses a --scenario name it cannot
// run, and ORs repeated --tag flags, so the restart pass turns a user --tag
// into the exact @restart scenarios that carry it. A pass with nothing in
// scope is skipped; if all are, this fails like exec.
//
// Exit: 0 when the first two passes passed (or had nothing to run), otherwise
// the worst code: 2 infra, 3 stale, 4 a scenario failed. A failing findings
// pass is the expected state and does not fail the run; its infra and stale
// codes still do.
//
// Every run id is also written to .attest/last-test.json ({"runs": [...]}, in
// pass order) for `npm run export` and the example runner's publish.

import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, matchesGlob, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixtures, fullProject } from './full.mjs';
import { runIdsOf, writeLastTest } from './run-list.mjs';

const full = fullProject();
if (full) process.env.HA_PROJECT = full;

const RESTART_TAG = '@restart';
const FINDING_TAG = '@finding';
// Scenarios the parallel pass runs at once, unless --sessions or BDD_SESSIONS
// says otherwise. Pinned rather than left to Attest's default: under host load
// (load average 13-17) more browsers at once timed out navigations that pass
// at 4 (12 timeouts in one run; the same files 18/18 at
// 4). scripts/ha.sh starts one `ready` instance per session by the same
// variable, so every concurrent scenario holds an instance of its own.
const DEFAULT_SESSIONS = '4';
const REPO_ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const APP = 'tests/bdd';
const ACCEPTANCE_ROOT = join(REPO_ROOT, APP, 'acceptance');
const COMPILED_ROOT = join(ACCEPTANCE_ROOT, 'compiled');
const ATTEST = join(REPO_ROOT, 'node_modules', '.bin', 'attest');
// Attest prints this on every "selection is empty" refusal (exit 2).
const NOTHING_TO_RUN = '— nothing to run.';

function parseArgs(argv) {
  const scopes = [];
  const tags = [];
  const scenarios = [];
  const passThrough = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const takesValue = ['--tag', '--scenario', '--sessions', '--var', '--runs-root', '--base-url'].includes(arg);
    if (takesValue && argv[i + 1] === undefined) throw new Error(`${arg} needs a value`);
    if (arg === '--tag') tags.push(argv[++i].startsWith('@') ? argv[i] : `@${argv[i]}`);
    else if (arg === '--scenario') scenarios.push(argv[++i]);
    else if (arg === '--sessions') i += 1; // the parallel pass forwards it; the restart pass is always 1
    else if (takesValue) passThrough.push(arg, argv[++i]);
    else if (arg.startsWith('-')) passThrough.push(arg);
    else scopes.push(arg);
  }
  const sessionsAt = argv.indexOf('--sessions');
  const count = sessionsAt >= 0 ? argv[sessionsAt + 1] : (process.env.BDD_SESSIONS ?? DEFAULT_SESSIONS);
  if (!/^[1-9]\d*$/.test(count)) throw new Error(`--sessions / BDD_SESSIONS must be a positive integer, not "${count}"`);
  return { scopes, tags, scenarios, passThrough, sessions: ['--sessions', count] };
}

/** Run a command, mirroring its output, and return its exit code plus what it printed. */
function run(command, args, env) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, { cwd: REPO_ROOT, env: { ...process.env, ...env }, stdio: ['inherit', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
      process.stdout.write(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
      process.stderr.write(chunk);
    });
    child.on('error', reject);
    child.on('close', (code) => resolvePromise({ code: code ?? 1, stdout, stderr }));
  });
}

function compiledPlans(dir = COMPILED_ROOT) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return compiledPlans(path);
    return name.endsWith('.plan.json') ? [JSON.parse(readFileSync(path, 'utf8'))] : [];
  });
}

/** Whether an acceptance-relative feature path falls inside the positional scopes. */
function inScope(feature, scopes) {
  if (scopes.length === 0) return true;
  const file = join(ACCEPTANCE_ROOT, feature);
  return scopes.some((scope) => {
    const target = resolve(process.cwd(), scope);
    if (/[*?[{]/.test(scope)) return matchesGlob(file, target);
    return file === target || !relative(target, file).startsWith('..');
  });
}

/** Runnable scenarios in the freshly compiled plans, within the positional scopes. */
function compiledScenarios(scopes) {
  return compiledPlans()
    .filter((plan) => inScope(plan.feature, scopes))
    .flatMap((plan) => plan.scenarios.map((scenario) => ({ name: scenario.name, tags: scenario.tags })));
}

/**
 * One pass: compile with its exclusions, then exec. `select` sees the compiled
 * scenarios and returns the extra exec selectors, or null for "nothing here".
 */
async function pass(label, { exclude, execArgs, select, before }) {
  process.stdout.write(`\nbdd: pass ${label}\n`);
  // A caller's own ATTEST_EXCLUDE_TAGS (e.g. @ai-service on a slow machine)
  // adds to each pass's exclusions instead of being replaced by them.
  const env = { ATTEST_EXCLUDE_TAGS: [exclude, process.env.ATTEST_EXCLUDE_TAGS].filter(Boolean).join(',') };
  const compiled = await run(ATTEST, ['compile', '--app', APP, '--strict'], env);
  if (compiled.code !== 0) return { label, code: compiled.code, runId: null, status: 'compile failed' };
  const selectors = select(compiledScenarios(scopes));
  if (selectors === null) return { label, code: 0, runId: null, status: 'nothing to run' };
  if (before) {
    try {
      await before();
    } catch (error) {
      process.stderr.write(`bdd: ${error instanceof Error ? error.message : error}\n`);
      return { label, code: 2, runId: null, status: 'reset failed' };
    }
  }
  const args = [...execArgs, ...selectors];
  const executed = await run(ATTEST, ['exec', '--app', APP, ...args], env);
  const runLine = /^run (\S+): (\S+)$/m.exec(executed.stdout);
  if (executed.code === 2 && executed.stderr.includes(NOTHING_TO_RUN)) return { label, code: 0, runId: null, status: 'nothing to run' };
  return { label, code: executed.code, runId: runLine?.[1] ?? null, status: runLine?.[2] ?? `exit ${executed.code}` };
}

const { scopes, tags, scenarios, passThrough, sessions } = parseArgs(process.argv.slice(2));
// stdout is piped through this script, so Attest would think it is not on a
// terminal and skip the live dashboard; ask for it when a person is watching.
const serve = process.stdout.isTTY && !passThrough.includes('--no-serve') && !passThrough.includes('--serve') ? ['--serve'] : [];
const asScenarioArgs = (names) => [...new Set(names)].flatMap((name) => ['--scenario', name]);

// The serial passes run only scenarios carrying their tag, narrowed to any
// --tag / --scenario the caller gave.
const onlyTagged = (tag) => (runnable) => {
  if (tags.length === 0 && scenarios.length === 0) return [];
  const chosen = runnable
    .filter((scenario) => scenario.tags.includes(tag))
    .filter((scenario) => tags.length === 0 || tags.some((wanted) => scenario.tags.includes(wanted)))
    .filter((scenario) => scenarios.length === 0 || scenarios.includes(scenario.name));
  return chosen.length > 0 ? asScenarioArgs(chosen.map((scenario) => scenario.name)) : null;
};

const results = [];
// A standalone test keeps each finished ID as it goes. A full run only
// releases IDs once all three passes have finished.
const record = (result) => {
  results.push(result);
  if (!full) writeLastTest(results);
};
writeLastTest(results);
record(
  await pass('parallel', {
    exclude: `${RESTART_TAG},${FINDING_TAG}`,
    execArgs: [...scopes, ...tags.flatMap((tag) => ['--tag', tag]), ...sessions, ...passThrough, ...serve],
    // @restart scenarios are compiled out here; keep only the names that remain.
    select: (runnable) => {
      if (scenarios.length === 0) return [];
      const names = scenarios.filter((name) => runnable.some((scenario) => scenario.name === name));
      return names.length > 0 ? asScenarioArgs(names) : null;
    },
  }),
);
record(
  await pass('restart (one at a time)', {
    exclude: FINDING_TAG,
    execArgs: [...scopes, '--tag', RESTART_TAG, '--sessions', '1', ...passThrough, ...serve],
    select: onlyTagged(RESTART_TAG),
  }),
);
// A known failure is only demonstrated from the state it was recorded in. By
// now the earlier passes have changed the shared instances (backups set up,
// zones and dashboards added, locks moved), which makes some of these
// scenarios fail at a different step than the one recorded. So the findings
// pass starts from freshly reset instances.
// BDD_SKIP_FINDINGS_RESET=1 skips it (instances you just reset yourself).
async function resetInstances() {
  if (full) return fixtures('reset');
  if (process.env.BDD_SKIP_FINDINGS_RESET) return;
  process.stdout.write('\nbdd: resetting instances so known failures start from a clean state\n');
  const reset = await run('bash', ['scripts/ha.sh', 'reset'], {});
  if (reset.code !== 0) throw new Error(`scripts/ha.sh reset failed (exit ${reset.code}); not running known-failure scenarios on dirty instances`);
}

record({
  ...(await pass('known failures (one at a time)', {
    before: resetInstances,
    exclude: '',
    execArgs: [...scopes, '--tag', FINDING_TAG, '--sessions', '1', ...passThrough, ...serve],
    select: onlyTagged(FINDING_TAG),
  })),
  expectedToFail: true,
});

// The pass list as data (scripts/run-summary.mjs reads it): which run id
// belongs to which pass, and which pass is expected to fail.
mkdirSync(join(REPO_ROOT, APP, '.attest'), { recursive: true });
writeFileSync(
  join(REPO_ROOT, APP, '.attest', 'last-bdd.json'),
  `${JSON.stringify({ finishedAt: new Date().toISOString(), passes: results.map(({ label, runId, status, code, expectedToFail }) => ({ label, runId, status, code, expectedToFail: expectedToFail === true })) }, null, 2)}\n`,
);

process.stdout.write('\nbdd: summary\n');
for (const result of results) process.stdout.write(`  ${result.label}: ${result.runId ? `run ${result.runId} ` : ''}${result.status}\n`);
const findings = results.find((result) => result.expectedToFail);
if (findings?.code === 0 && findings.runId) {
  // Per-scenario verdicts are in that run's report; a pass here means every one passed.
  process.stdout.write('  every known-failure scenario passed on this release: review their @finding tags\n');
}
const ran = results.filter((result) => result.status !== 'nothing to run');
if (ran.length === 0) {
  process.stderr.write('bdd: nothing to run in any pass for this selection\n');
  process.exit(2);
}
// Worst code wins, with "a scenario failed" (4) outranked only by the harness
// failing to do its job (2) or stale artifacts (3).
const codes = ran.map((result) => (result.expectedToFail && result.code === 4 ? 0 : result.code));
const exitCode = codes.includes(2) ? 2 : codes.includes(3) ? 3 : codes.includes(4) ? 4 : Math.max(0, ...codes);
// Keep incomplete batches local. last-bdd.json still records everything that ran.
if (full) {
  if (new Set(runIdsOf(results)).size !== 3 || codes.some((code) => code !== 0 && code !== 4)) {
    console.error('bdd: incomplete suite, withholding publication');
    process.exit(exitCode === 3 ? 3 : 2);
  }
  writeLastTest(results);
}
process.exit(exitCode);
