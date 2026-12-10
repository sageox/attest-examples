---
name: dokploy-bdd-run
description: Run the Dokploy BDD scenarios and report verdicts and run IDs, optionally exporting the run. Suits a small, cheap model; never edits code. For "run the Dokploy BDDs" or "export the run".
---

# Run the Dokploy BDDs and report

**You run commands and report what they printed.** You do not fix, edit,
commit or push. Anything unexpected: report it exactly and stop.

Writing scenarios and drivers, and working out why one failed, is work for a
stronger model, not this brief.

## Inputs

- `DOKPLOY_VERSION`: the release, e.g. `v0.31.4` (default: whatever the fixture already runs).
- `SCOPE`: nothing (all runnable scenarios), feature paths, or `--tag @<tag>`.
- `EXPORT`: `yes` to freeze the finished run afterwards.

## Steps

From this example's directory (`dokploy/`):

```bash
pnpm run status                            # every slot "running"; else: pnpm run up
start=$(date +%s)
pnpm run test <scope or nothing>
echo "wall_seconds=$(( $(date +%s) - start ))"
cat .attest/last-test.json                 # the run IDs this test produced
```

- A version change: `cd e2e && DOKPLOY_VERSION=<tag> fixture/dokploy.sh reset` first (about 3 min per instance).
- **Keep two sessions or more:** `pnpm run test` passes `--sessions 2` unless you give another number. A scenario with two personas (Morgan and Riley) needs two sessions at once; at 1 it can never start (`GANG_TOO_LARGE`).
- The run prints `run run_<id>: passed|failed`. Read its report:

```bash
R=e2e/.attest/runs/<run id>/run-report.json
jq -r '.scenarios[] | "\(.report.outcome)\t\(.report.durationMs)ms\t\(.report.scenario.name // .report.scenario)"' "$R"
jq -r '.scenarios[] | select(.report.outcome != "passed") | .report.diagnostics[]? | select(.code | test("scenario-failed|bootstrap")) | .message' "$R"
```

## Export (only when EXPORT=yes)

```bash
pnpm run export                            # prints one frozen export directory per run
```

- Export the run you got, passed or failed. Never re-run to get a greener run to export.
- Export before `pnpm run down`: the Dokploy version record goes away with the instances.

## Report exactly this

```
RUN run_<id> version=<release> scope=<scope> verdict=<passed|failed|infra>
COUNTS total=<n> passed=<n> failed=<n>
WALL wall_seconds=<n>
FAILED <scenario> | <failure message>        (one line each, or "none")
RELOADS <scenarios whose data shows reloaded: true, or "none">
INFRA <error before any scenario ran, verbatim, or "none">
EXPORTED <export directory, or "not requested", or the error verbatim>
```

## Rules

- An error before scenarios run (Docker, Shuru, `checkpoint "attest-base" does not exist`, `could not be admitted`) is INFRA. Retry once and report both attempts.
- `no onboarding Dokploy came free` is INFRA: read the last lines of `e2e/.dokploy/<project>/recycle-*.log` and report them.
- Never re-run one failed scenario to get a pass. Report the run you got.
- Never read `e2e/.dokploy/*/owner.json` or `member.json`: they hold credentials.
