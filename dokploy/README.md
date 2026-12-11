# Dokploy example

**Plain-language BDD scenarios of [Dokploy](https://github.com/Dokploy/dokploy)'s web UI, run by [Attest](https://www.npmjs.com/package/@sageox/attest) in a real browser against disposable, version-pinned Dokploy instances.**

Each scenario checks the last place a user would look: the app answers on its domain, the variable reached the container, the setup page is gone.

This example is not affiliated with, endorsed by, or supported by the Dokploy project. It installs and drives Dokploy's published Docker image, unmodified.

```mermaid
flowchart LR
    F["Scenario<br/>(plain language)"] --> A["attest exec"]
    A --> VM["microVM<br/>real Chromium"]
    VM --> D["Dokploy instance<br/>own Docker, Swarm, Traefik"]
    D --> P["deployed app<br/>on its domain"]
    A --> R["Run report<br/>screenshot per step"]
```

## What it tests

| | |
|---|---|
| Runnable scenarios | 35: first run, applications, domains, Compose, databases, deployment logs, team and permissions |
| Specified, not yet runnable | 205 `@pending` scenarios: what a user does, waiting for their steps |
| Dokploy release | v0.31.4 by default; `DOKPLOY_VERSION=<tag>` pins another |

[`e2e/README.md`](e2e/README.md) lists the areas and explains the fixture.

## Prerequisites

- Apple Silicon macOS or ARM64 Linux with `/dev/kvm`.
- Node.js 22.15 or newer, and pnpm.
- Docker. Colima works; the fixture uses the `colima` context unless `DOKPLOY_DOCKER_CONTEXT` names another. Four instances need about 4 GiB of memory.
- [Shuru](https://github.com/superhq-ai/shuru) 0.7 or newer, the microVM the browser runs in.
- The Attest session image, once per machine, after `pnpm install`: `bash node_modules/@sageox/attest/scripts/attest-base/build.sh`.

`pnpm run check` needs only Node.js and pnpm.

## Run it

From the repository root, `./example dokploy all` runs the full suite and **publishes the report publicly**. Use a trusted network. The run uses its own project, registry mirror and network, even if `DOKPLOY_PROJECT` is set. The configured host ports must be free. Docker rejects a port conflict without replacing an existing instance.

After export or an interrupted run, cleanup blocks new replacements and waits up to ten minutes for active workers. It removes only this run’s Docker resources, then checks twice, two seconds apart, before deleting fixture state. A timeout or remaining resources fail cleanup and leave the state for diagnosis.

For a local run without publication:

```bash
./example dokploy check     # type check, lint, compile; no Docker
./example dokploy up        # four isolated Dokploy instances, about 5 min cold
./example dokploy test      # compile and run the 35 scenarios
./example dokploy export    # freeze the runs of that test
./example dokploy down      # remove the instances
```

Or in this directory, which also works copied out on its own:

```bash
pnpm install
pnpm run check
pnpm run up
pnpm run test               # arguments go to attest exec, e.g. --tag @regression
pnpm run export             # prints one export directory per run
pnpm run report             # offline HTML report, a screenshot per step
pnpm run down
```

- `test` records the runs it produced in `.attest/last-test.json`; `export` freezes those, with the Dokploy version and image they ran.
- Export before `down`: the version record goes away with the instances.
- While the fixture is up, a never-set-up Dokploy's setup page is reachable from your LAN. Run it on a network you trust.

## Known limits

- `DOKPLOY_BIND` set to one LAN address: the fixture's own health and seed requests still call loopback, so `up` waits until it times out. Keep the default bind.
- Changed port settings (`DOKPLOY_PORT_*`) are not applied to instances that already run. Run `pnpm run down` first.
- With manual `up` and `down`, an onboarding instance that a scenario used is replaced in the background. Give it about two minutes after `test` before `down`, or run `down` again.

## Layout

| Path | What |
|---|---|
| `e2e/` | The suite: fixture, scenarios, drivers. Written to Dokploy's conventions (pnpm, Biome) so it can be lifted out on its own |
| `scripts/run-tests.mjs` | `pnpm run test`: compile, run, record the run IDs |
| `scripts/export-run.mjs` | `pnpm run export`: freeze finished runs |
| `AGENTS.md` | Working rules for people and coding agents |

## Rules

- **Never modify Dokploy** to make a scenario pass.
- **Check the outcome a user would check**, never a toast alone.
- **Synthetic data only.** Personas Riley, Morgan, Jordan, Casey; generated credentials, never committed.
