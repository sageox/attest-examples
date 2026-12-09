---
name: ha-bdd-run
description: Run the Home Assistant BDDs on one HA release and report verdicts and run ids. For the cheapest model; never edits code. Use for "run the BDDs" or "did the suite pass".
---

# Run the Home Assistant BDDs and report

**You run commands and report what they printed.** You do not fix, edit,
commit, push or publish. Anything unexpected: report it exactly and stop.

## Inputs

- `HA_VERSION`: the release, e.g. `2026.11.0`.
- `SCOPE`: `all`, feature paths, or `--tag @<tag>`.
- Optional `HA_PROJECT` and its ports, when another run shares this machine: `HA_PORT_FRESH`, `HA_PORT_ONBOARDING`, `HA_PORT_READY`. Keep each project in its own block of 10 ports.
- The rest follow: the pool takes the 4 ports after ready (`HA_PORT_POOL`), the port forwarder 8196 for the default project, fresh + 9 otherwise (`HA_PORT_ALT`).

## Steps

```bash
export DOCKER_CONTEXT=colima ANTHROPIC_API_KEY=placeholder
start=$(date +%s)
HA_VERSION=<release> npm run -s ha:reset
npm test -s -- <scope or nothing>       # three passes; ends with "bdd: summary"
echo "wall_seconds=$(( $(date +%s) - start ))"
```

`ha:reset` starts 7 Home Assistant containers per project (one `fresh`, 2 `onboarding`, 4 `ready`) plus the sidecars, and seeds every `ready` instance. Each scenario holds an instance of its own while it runs.

- `BDD_SESSIONS` sets how many scenarios run at once. Set it before `ha:reset` too, for one `ready` instance each. Keep 4 on a loaded machine: more browsers time out navigations.
- Run `npm run up:os` first: `ha:reset` does not start the Home Assistant OS VM (slot `supervised`). Without it the `@supervised` scenarios fail as infra.
- A used onboarding instance is recycled in the background, logged to `.ha/<project>/recycle-<service>.log`.

<details>
<summary>First-run costs and opt-outs</summary>

- `npm run up:os` (`scripts/haos.sh up`) takes about 3 min cold, 40 s with `haos.sh reset`; `haos.sh down` when finished.
- The first `ha:reset` pulls the AI model and speech services (about 20 min, cached after).
- `ATTEST_EXCLUDE_TAGS=@ai-service` skips the two AI scenarios; report that you did.
- `HA_SKIP_AI=1` on `ha.sh up` leaves the AI and speech services out entirely (no 7 GB model). Use it only with a scope that has no voice or AI scenarios.

</details>

`npm test` runs three passes, prints each run id under `bdd: summary`, and writes them in order to `.attest/last-test.json`:

| Pass | Runs | Why |
|---|---|---|
| `parallel` | everything except `@restart` and `@finding` scenarios, 4 at a time (`BDD_SESSIONS` or `--sessions` changes it), each on its own instance | the normal run |
| `restart (one at a time)` | only `@restart` scenarios, `--sessions 1` | a restart takes the shared instance offline for everyone beside it |
| `known failures (one at a time)` | only `@finding` scenarios, `--sessions 1`, last, after a `ha.sh reset` | each replays, from clean state, a failure an earlier run showed; failing is expected |

A pass shows `nothing to run` when the scope holds none of its scenarios. That is
not a failure. Read the report of EACH pass that has a run id:

```bash
R=tests/bdd/.attest/runs/<run id>/run-report.json
jq -r '"total_ms=\(.durationMs)", (.scenarios[] | "\(.report.outcome)\t\(.report.durationMs)ms\t\(.report.scenarioName // .scenarioName // .id)")' "$R"
jq -r '.scenarios[] | select(.report.outcome != "passed") | .report.steps[] | select(.status != "passed") | "\(.status): \(.text // .stepText // "")"' "$R" | head -20
```

## Report exactly this

One `RUN` + `COUNTS` pair per pass, in pass order:

```
RUN parallel run_<id or none> version=<release> scope=<scope> verdict=<passed|failed|nothing to run>
COUNTS total=<n> passed=<n> failed=<n> skipped=<n>
RUN restart run_<id or none> version=<release> scope=<scope> verdict=<passed|failed|nothing to run>
COUNTS total=<n> passed=<n> failed=<n> skipped=<n>
RUN findings run_<id or none> version=<release> scope=<scope> verdict=<passed|failed|nothing to run>
COUNTS total=<n> passed=<n> failed=<n> skipped=<n>
FIXED? <each @finding scenario that PASSED, or "none">
WALL wall_seconds=<n>
FAILED <pass> | <scenario> | <first failing step> | <status>
INFRA <error before any scenario ran, verbatim, or "none">
```

The suite passed only if the parallel and restart passes passed. A failing findings pass is the expected state; list a `@finding` scenario that passes under `FIXED?` for triage.

## Rules

- An error before scenarios run (Docker, npm, Shuru, `Timed out waiting for CDP websocket`) is INFRA. Retry once and report both attempts.
- `no ready Home Assistant came free` or `no onboarding Home Assistant came free` is INFRA too: the pool was too small or a recycle failed. Report the scenario and the recycle log's last lines.
- `@sidecar` scenarios need the sidecars `npm run up` starts. Only against an instance started without them: `ATTEST_EXCLUDE_SIDECARS=1`.
- Never re-run one failed scenario to get a pass. Report the run you got.
- Never read `.ha/*/owner.json`, `member.json` or `observer.json`: they hold credentials.
- To publish the runs afterwards, use **ha-bdd-publish**.
