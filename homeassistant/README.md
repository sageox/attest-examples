# Home Assistant example

**Plain-language BDD tests of Home Assistant's own web UI, run with [Attest](https://github.com/sageox/attest) against real, disposable Home Assistant instances.** Pin any Home Assistant release, so a past regression replays red on the release that had it and green on the one that fixed it.

This example is not affiliated with, endorsed by or sponsored by Home Assistant, Nabu Casa or the Open Home Foundation. It tests the unmodified, published Home Assistant images.

```mermaid
flowchart LR
    F["Gherkin scenario<br/>(plain user language)"] --> A["attest exec"]
    A --> VM["Shuru microVM<br/>(real Chromium)"]
    VM -->|"http://host-LAN-IP:812x"| HA["Home Assistant container<br/>HA_VERSION=any tag"]
    A --> R["Run report<br/>+ screenshots"]
```

## What it tests

| Area | Runnable scenarios | Still `@pending` |
|---|---|---|
| Automations, scripts, scenes, helpers | 99 | 0 |
| Dashboards, panels and energy | 93 | 4 |
| Settings | 71 | 0 |
| System (backups, updates, voice, tools, login, apps, config) | 84 | 12 |
| Onboarding | 6 | 0 |
| Harness and fixture checks (`features/common/`) | 19 | 0 |

- **372 runnable.** `npm run check` prints the current totals.
- **10 are tagged `@finding`.** Each failed in a run of this suite on Home Assistant 2026.11.0 and is expected to fail there; the comment above the scenario says what the run showed. They run last, on their own.
- **16 are `@pending`.** Each says why above it. Most need an outside account a person must own, the phone app's own screens, or something 2026.11.0 does not offer.
- **`@regression` scenarios** replay an issue Home Assistant has fixed, named above the scenario by its public issue number.
- **`*.docs.feature` files** cover flows Home Assistant's own user docs describe, each with the doc URL above it.

The suite was written on an earlier Attest release. On Attest 0.2.0 it type-checks and compiles; it has not had a full run on 0.2.0 yet.

## Before you start

| Need | Why | Get it |
|---|---|---|
| Apple Silicon macOS or ARM64 Linux with `/dev/kvm` | Attest's browser sessions run in Shuru microVMs. The suite was built on macOS; `up:os` is macOS-only (Homebrew QEMU, HVF) | |
| Node.js 22.15 or newer | Attest | |
| Docker | The Home Assistant containers and sidecars | Colima works: `colima start`, then `export DOCKER_CONTEXT=colima` |
| Shuru | The microVM backend | `brew tap superhq-ai/tap && brew install shuru` |
| The session image | The browser VM's disk; about 30 s, safe to repeat | `node_modules/@sageox/attest/scripts/attest-base/build.sh` after `npm install` |
| Homebrew QEMU, for `all` and `up:os` | The Home Assistant OS VM | `brew install qemu` |

The full suite needs roughly 10 CPUs and 48 GiB for Docker and takes about 2 hours. A single feature file runs on far less; `HA_SKIP_AI=1` leaves out the local AI and speech services (a 7 GB model) when the scenarios you run do not use them.

## Run it

For **all 372 runnable scenarios**, prepare the tools above, export `ANTHROPIC_API_KEY`, and sign in with `ox login` as a team admin. From the repository root:

```bash
./example homeassistant install
./example homeassistant all      # runs and publicly publishes three reports
```

The unfiltered `all` needs Apple Silicon macOS. It starts the containers, local AI and speech services, and Home Assistant OS VM in a disposable project. It resets both fixtures before known failures and deletes the project's state on exit. Shared model and image caches remain. Keep the default ports free. Unset `HA_SKIP_AI`, `ATTEST_EXCLUDE_TAGS`, `ATTEST_EXCLUDE_SIDECARS` and `BDD_SKIP_FINDINGS_RESET` for this run.

To control the fixtures yourself, including for filtered tests:

```bash
./example homeassistant up       # 7 Home Assistant containers and the sidecars
./example homeassistant check    # type check and attest compile --strict; needs nothing running
(cd homeassistant && npm run up:os)   # add the VM for supervised cases
./example homeassistant test     # compile, then run every scenario (three passes)
./example homeassistant publish  # freeze every run of that test and publish each to SageOx
(cd homeassistant && scripts/haos.sh down)
./example homeassistant down     # delete the container state
```

Or inside this directory, which also works copied out on its own:

```bash
npm install
npm run up
export ANTHROPIC_API_KEY=...     # see "LLM key" below
ATTEST_EXCLUDE_TAGS=@supervised npm test    # container-only run
npm run report                   # the HTML report, a screenshot per step
npm run down
```

`npm test` is three passes, each its own Attest run:

| Pass | Runs | Why |
|---|---|---|
| parallel | everything except `@restart` and `@finding`, 4 scenarios at a time (`BDD_SESSIONS`) | the normal run |
| restart | `@restart` scenarios, one at a time | a restart takes the instance offline for everything beside it |
| known failures | `@finding` scenarios, one at a time, after a reset | each is expected to fail and may leave a global setting changed |

It exits 0 when the first two passes pass, prints every run id, and writes them in order to `.attest/last-test.json`. `npm run export` freezes each of those runs (or the run ids you name) and prints one export directory per line; publishing sends all of them, not only the newest.

### Scenarios that need the Home Assistant OS VM

The 13 runnable scenarios tagged `@supervised` (apps, hardware, storage, Supervisor backups and updates) run against one Home Assistant OS virtual machine, which the containers cannot stand in for. Start it before `test`:

```bash
npm run up:os                    # scripts/haos.sh up: about 3 min cold, plus a 330 MB image download once
scripts/haos.sh down             # when finished
```

Only unfiltered `all` starts the VM automatically. Without it those scenarios fail. To leave them out: `ATTEST_EXCLUDE_TAGS=@supervised npm test`.

## Replay a regression by version

```bash
HA_VERSION=2026.7.0 npm run ha:reset && npm test -- --tag @frontend-52987   # red
HA_VERSION=2026.7.2 npm run ha:reset && npm test -- --tag @frontend-52987   # green
```

`ha:reset` deletes every instance's state, so each version starts clean. The export records the version it ran as `ha_version`; export before the next reset.

## Fixtures

| Slot | Instances | State |
|---|---|---|
| `fresh` | 1, port 8123 | Never onboarded. Read-only scenarios only. |
| `onboarding` | 2 (`HA_ONBOARDING_INSTANCES`) | Never onboarded. Each journey holds one; `ha.sh` recycles it afterwards. |
| `ready` | 4 (`HA_READY_INSTANCES`, else `BDD_SESSIONS`) | Onboarded over REST, demo devices, seeded energy and history. One per running scenario. |
| `supervised` | 1 Home Assistant OS VM, port 8300 (`npm run up:os`) | Apps, hardware, storage and Supervisor backups. `scripts/haos.sh reset` takes about 40 s. |

`up` also starts the sidecars `@sidecar` scenarios need: an MQTT broker, mDNS and DHCP announcers, mock radios and a port forwarder ([ha/sidecars/README.md](ha/sidecars/README.md)).

<details>
<summary>How the fixtures work, and where credentials live</summary>

- `ha/compose.yaml` runs one container per slot from `ghcr.io/home-assistant/home-assistant:${HA_VERSION}`. State lives in Docker volumes that `down` deletes.
- `scripts/ha.sh up` completes onboarding for `ready` through Home Assistant's own REST endpoints and waits until the demo lights exist.
- The owner's username and password are random per run, written to `.ha/<project>/owner.json` (mode 0600, gitignored), and typed into the login form by the session without passing through driver code.
- `up` also adds Casey, a household member without admin rights (`member.json`), and one read-only observer token (`observer.json`) that device-state checks use.
- The microVM reaches Home Assistant at the host's LAN address. Override with `HA_HOST`; ports with `HA_PORT_FRESH`, `HA_PORT_ONBOARDING`, `HA_PORT_READY`.
- All data is synthetic: personas, homes, devices, media files ([NOTICE.md](NOTICE.md)).

</details>

## LLM key

The shipped scenarios use deterministic actions only and are written to spend no tokens. The suite still declares a model for Attest's web executor, so `ANTHROPIC_API_KEY` must be exported for a browser run.

- On the Attest release the suite was written on, any non-empty value passed that check and run reports showed zero model calls. This has not been re-checked on 0.2.0.
- A scenario you add that uses `act` or `extract` needs a real key.

## Publishing

`./example homeassistant publish` publishes every run of the last `test` to the SageOx team listed for this example in the repository's `examples.json`. It needs `ox login` as an admin of that team. Published reports are public.

## Layout

| Path | What it is |
|---|---|
| `tests/bdd/acceptance/features/` | Gherkin scenarios |
| `tests/bdd/acceptance/business-actions/`, `verifications/` | Step phrases mapped to driver calls and assertions |
| `tests/bdd/acceptance/drivers/web/` | Verbs per Home Assistant area |
| `tests/bdd/executors/ha-ui.ts` | Trusted clicks and typing through Home Assistant's shadow DOM |
| `ha/`, `scripts/` | The Home Assistant instances, sidecars and their up/down/reset tooling |
| `.claude/skills/ha-bdd-*` | Agent skills for authoring, running, triaging, replaying and publishing |

Authoring more scenarios: read [AGENTS.md](AGENTS.md).
