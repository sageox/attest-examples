import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fixtures, fullProject } from './full.mjs';
import { spawnSync } from 'node:child_process';

function sandbox(t) {
  const cwd = process.cwd();
  const root = mkdtempSync(join(tmpdir(), 'ha-all-'));
  process.chdir(root);
  t.after(() => {
    process.chdir(cwd);
    rmSync(root, { recursive: true, force: true });
  });
  const project = fullProject(randomUUID());
  mkdirSync('scripts');
  for (const part of ['ha', 'haos']) {
    writeFileSync(`scripts/${part}.sh`, `
      test "$HA_PROJECT" = "${project}" || exit 1
      echo "${part} $1" >> calls
      test ! -f "fail-${part}-$1"
    `);
  }
  return {
    project,
    calls: () => existsSync('calls') ? readFileSync('calls', 'utf8').trim().split('\n') : [],
    run: (action, check = () => {}) => fixtures(action, project, check),
  };
}

test('failed preflight and pre-existing disks are untouched even after finally', (t) => {
  const { project, calls, run } = sandbox(t);
  assert.throws(() => fullProject('../other'));
  assert.throws(() => run('up', () => { throw new Error('preflight'); }), /preflight/);
  run('down');
  mkdirSync(`.ha/haos/${project}`, { recursive: true });
  assert.throws(() => run('up'), /reuse/);
  run('down');
  assert.deepEqual(calls(), []);
});

test('a failed first setup cleans up only Docker', (t) => {
  const { calls, run } = sandbox(t);
  writeFileSync('fail-ha-up', '');
  assert.throws(() => run('up'), /ha up failed/);
  run('down');
  assert.deepEqual(calls(), ['ha up', 'ha down']);
});

test('partially started VM gets cleanup, Docker still stops on VM teardown failure', (t) => {
  const { calls, run } = sandbox(t);
  writeFileSync('fail-haos-up', '');
  writeFileSync('fail-haos-down', '');
  assert.throws(() => run('up'), /haos up failed/);
  assert.throws(() => run('down'), /haos down failed/);
  assert.deepEqual(calls(), ['ha up', 'haos up', 'haos down', 'ha down']);
});

test('only this invocation can reset and remove its two fixtures', (t) => {
  const { calls, run } = sandbox(t);
  run('up');
  fixtures('down', fullProject(randomUUID()));
  run('reset');
  run('down');
  run('down');
  assert.deepEqual(calls(), ['ha up', 'haos up', 'ha reset', 'haos reset', 'haos down', 'ha down']);
});

test('full test records only complete batches and retains genuine failures', (t) => {
  const { project, run } = sandbox(t);
  run('up');
  for (const file of ['bdd.mjs', 'run-list.mjs', 'full.mjs']) {
    copyFileSync(new URL(file, import.meta.url), `scripts/${file}`);
  }
  mkdirSync('tests/bdd/acceptance/compiled', { recursive: true });
  mkdirSync('node_modules/.bin', { recursive: true });
  writeFileSync('node_modules/.bin/attest', `#!/bin/bash
    test "$HA_PROJECT" = "${project}" || exit 2
    if [ "$1" = compile ]; then exit 0; fi
    case "$*" in
      *@restart*) echo "run run_restart: passed";;
      *@finding*) echo "run run_findings: failed"; exit 4;;
      *) if test -f green; then echo "run run_parallel: passed"; else echo "run run_parallel: failed"; exit 4; fi;;
    esac
  `, { mode: 0o755 });
  const testSuite = () => spawnSync(process.execPath, ['scripts/bdd.mjs'], {
    env: { PATH: process.env.PATH, ATTEST_EXAMPLE_INVOCATION: project.slice('ha-all-'.length) },
  }).status;
  const ids = () => JSON.parse(readFileSync('.attest/last-test.json')).runs;
  assert.equal(testSuite(), 4);
  assert.deepEqual(ids(), ['run_parallel', 'run_restart', 'run_findings']);
  writeFileSync('green', '');
  assert.equal(testSuite(), 0); // only known findings failed
  writeFileSync('fail-haos-reset', '');
  assert.equal(testSuite(), 2);
  assert.deepEqual(ids(), []);
  const { passes } = JSON.parse(readFileSync('tests/bdd/.attest/last-bdd.json'));
  assert.equal(passes[0].runId, 'run_parallel');
  assert.equal(passes[2].status, 'reset failed');
});
