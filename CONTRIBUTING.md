# Contributing to Attest examples

Open an issue to propose an example or report a problem. For changes to the Attest runner itself, use the [Attest repository](https://github.com/sageox/attest).

Keep each example in its own directory. Include prerequisites, a reproducible run command, and the expected result. Use synthetic test data and document the source and license of third-party material. In your pull request, describe what you ran and what you observed.

## Each example stands alone

An example directory has its own `package.json`, lockfile and README, and depends on nothing outside itself: copied out of this repository, it still installs and runs. The root `./example` command uses the package scripts below, with pnpm when `packageManager` names pnpm and npm otherwise.

| Script | Contract |
|---|---|
| `up` | Start the fixture. Safe to run twice. |
| `down` | Remove the fixture. |
| `check` | Static checks only, with no fixture: type check and `attest compile --strict`. Must pass on a GitHub-hosted Linux runner. |
| `test` | Compile and run the scenarios, passing extra arguments to the suite. Before exiting, write `.attest/last-test.json` as `{"runs": ["run_…"]}` with every run ID this invocation produced, in order. Exit with the suite's code. |
| `export` | Freeze every run in `.attest/last-test.json`, or the run IDs given as arguments, with Attest's `exportFrozenRun`. Print one absolute export directory per line on stdout, in the same order, and nothing else. Print an already exported run again without rebuilding it. Fail on a run that did not finish. |

For full runs with additional fixture requirements, define `up:all` and `down:all` together. A bare `./example <name> all` uses those scripts when present and supplies one random `ATTEST_EXAMPLE_INVOCATION` UUID to setup, test, export and cleanup. Use it to distinguish resources created by this run from pre-existing ones. Cleanup must tolerate partial startup. Explicit test arguments use the ordinary scripts.

The runner expects Attest snapshots and reports in `.attest/runs/<run-id>/` under the Attest app and frozen reports in `.attest/exports/<run-id>/` under the example. If the app lives in a subdirectory or has multiple passes, check the app path and coverage logic in [scripts/evidence.mjs](scripts/evidence.mjs).

Other scripts may sit beside these five. The README of each example states that it is not affiliated with the project it tests.

To add an example, add its directory, an entry in [`examples.json`](examples.json) (shape: [`examples.schema.json`](examples.schema.json)), and regenerate the README table. Then run the repository checks:

```sh
node scripts/check.mjs --write
node --test "tests/*.test.mjs"
```

See the [code of conduct](CODE_OF_CONDUCT.md) and report security concerns through the [security policy](SECURITY.md).

## Source Code in Issues
By including any source code in a bug report or feature request, you grant a full copyright license to SageOx Inc.

## Copyright

The resulting software is the exclusive copyright of SageOx Inc. By submitting a pull request, you grant SageOx Inc. a full copyright license to your contribution.
