#!/usr/bin/env node
// Summarize the last `npm test` as Markdown: one line per pass, then every
// scenario that failed where a failure is not expected.
//
//   node scripts/run-summary.mjs            prints Markdown (append it to $GITHUB_STEP_SUMMARY)
//
// Known-failure scenarios (the last pass) are expected to fail: they are counted,
// never listed as failures. Writes `unexpected_failures=<n>` and `run_ids=a,b,c`
// to $GITHUB_OUTPUT when that is set.

import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ATTEST = join(dirname(fileURLToPath(import.meta.url)), '..', 'tests', 'bdd', '.attest');
const LIST_LIMIT = 40;

if (!existsSync(join(ATTEST, 'last-bdd.json'))) {
  process.stderr.write('run-summary: no tests/bdd/.attest/last-bdd.json; run `npm test` first\n');
  process.exit(1);
}
const { passes } = JSON.parse(readFileSync(join(ATTEST, 'last-bdd.json'), 'utf8'));

function scenarios(runId) {
  const report = JSON.parse(readFileSync(join(ATTEST, 'runs', runId, 'run-report.json'), 'utf8'));
  return report.scenarios.map((entry) => {
    const failed = entry.report.steps.find((step) => step.status === 'failed');
    return { name: entry.report.scenario, outcome: entry.report.outcome, failedStep: failed?.stepText ?? '' };
  });
}

const rows = [];
const unexpected = [];
const runIds = [];
for (const pass of passes) {
  if (!pass.runId) {
    rows.push(`| ${pass.label} | ${pass.status} | | | |`);
    continue;
  }
  runIds.push(pass.runId);
  const all = scenarios(pass.runId);
  const failed = all.filter((scenario) => scenario.outcome !== 'passed');
  rows.push(`| ${pass.label} | \`${pass.runId}\` | ${all.length} | ${all.length - failed.length} | ${failed.length}${pass.expectedToFail ? ' (expected)' : ''} |`);
  if (!pass.expectedToFail) unexpected.push(...failed.map((scenario) => ({ ...scenario, pass: pass.label })));
}

const lines = ['| Pass | Run | Scenarios | Passed | Failed |', '|---|---|---|---|---|', ...rows, ''];
if (unexpected.length === 0) {
  lines.push('No unexpected failures.');
} else {
  lines.push(`**${unexpected.length} unexpected failure${unexpected.length === 1 ? '' : 's'}**`, '');
  for (const scenario of unexpected.slice(0, LIST_LIMIT)) lines.push(`- ${scenario.name} (${scenario.pass}): ${scenario.failedStep || 'no failing step recorded'}`);
  if (unexpected.length > LIST_LIMIT) lines.push(`- ...and ${unexpected.length - LIST_LIMIT} more`);
}
process.stdout.write(`${lines.join('\n')}\n`);
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `unexpected_failures=${unexpected.length}\nrun_ids=${runIds.join(',')}\n`);
}
