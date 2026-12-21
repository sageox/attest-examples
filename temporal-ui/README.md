# Temporal Web UI example

**What an on-call engineer comes to the [Temporal Web UI](https://github.com/temporalio/ui) to do, as plain-language scenarios run by [Attest](https://www.npmjs.com/package/@sageox/attest) in a real browser.**

Each scenario seeds real workflows on Temporal's own pinned images, acts through the UI, and checks both the screen and Temporal itself.

This example is not affiliated with, endorsed by or sponsored by Temporal Technologies. It runs the Web UI and server unmodified.

```mermaid
flowchart LR
    F["Scenario<br/>(plain language)"] --> A["attest exec"]
    A --> VM["microVM<br/>real Chromium"]
    VM -->|"http://host-LAN-IP:14280"| G["gate<br/>fixture/gate.mjs"]
    G --> UI["temporalio/ui<br/>Web UI"]
    UI --> T["temporalio/temporal<br/>start-dev server"]
    G -->|"namespace, seed, ask"| T
    W["worker<br/>the store's workflows"] --> T
    A --> R["Run report<br/>screenshot per step"]
```

## What it tests

Riley is on call for an invented online store. Every scenario starts from a namespace of its own, so none depends on another.

| Area | Riley wants to… | Why it earns a scenario |
|---|---|---|
| Glance | See how many workflows are in each state | Status counts have disagreed with the list ([ui#3052](https://github.com/temporalio/ui/issues/3052)) |
| Triage | Show only the failed workflows | Daily triage; the Failures count was fixed in 2.60.1 ([ui#4274](https://github.com/temporalio/ui/pull/4274)) |
| Triage | Look up one order by its workflow ID | The filter builder broke on SQL visibility, which the dev server uses ([ui#3435](https://github.com/temporalio/ui/pull/3435)) |
| Triage | Send a link to a narrowed list; go Back to an earlier one | Back and forward have desynced from the list ([ui#3796](https://github.com/temporalio/ui/issues/3796)) |
| Triage | Save a view of stuck orders, get it back after a reload | Saved views moved to a new bar and menu in 2.61 |
| Triage | Hide child workflows | Children otherwise crowd the list; the "Parent" quick view hides them |
| Task failures | Find an order stuck on a bug in its own workflow code | It stays Running and looks healthy everywhere but the Failures view |
| Workflow page | Find out why an order failed | The core reason to open the UI ([ui#2841](https://github.com/temporalio/ui/issues/2841)) |
| Workflow page | See how often a payment retried, and why | The most-reacted open UI issue ([ui#884](https://github.com/temporalio/ui/issues/884)) |
| Workflow page | See how each order in a batch turned out | Child status seen from the parent ([ui#3101](https://github.com/temporalio/ui/issues/3101), open) |
| Workflow page | Follow a report from its first run to its latest | Continue-as-new chains, new in 2.61 ([ui#4195](https://github.com/temporalio/ui/pull/4195)) |
| Workflow page | Read a start time in UTC, then in Tokyo | Times reported to ignore the chosen zone ([ui#4197](https://github.com/temporalio/ui/issues/4197), open) |
| Act | Terminate a runaway order and record why | List and page disagreed after terminate ([ui#2826](https://github.com/temporalio/ui/issues/2826)) |
| Act | Cancel a paid order and see the customer refunded | Cancel runs the order's cleanup; Terminate skips it, and people confuse the two |
| Act | Rewind a failed order to just after its payment, once the fix ships | Reset points changed in 2.61 ([ui#4295](https://github.com/temporalio/ui/pull/4295)); the wrong point charges the card twice |
| Act | Move a waiting order to express with an Update; be told why a packed one refuses | A refused Update leaves no mark on the history, and only the dialog says why |
| Act | Approve a waiting order with a signal | Signal input swallowed keystrokes ([ui#3747](https://github.com/temporalio/ui/issues/3747), open) |
| Act | Terminate both stuck orders at once; terminate only what the list is narrowed to | A batch that dropped its filter caused a real incident ([ui#2602](https://github.com/temporalio/ui/issues/2602)) |
| Act | Start a copy of a shipped order under a new ID; be pointed to one already running | "Start Workflow Like This One" has an open report ([ui#2516](https://github.com/temporalio/ui/issues/2516)); the form is the most requested ([ui#2915](https://github.com/temporalio/ui/issues/2915)) |
| Schedules | Run the nightly report now; pause it during an incident, with a note | Recent Runs showed the wrong run ([ui#3289](https://github.com/temporalio/ui/issues/3289)); a Paused badge looked like Running ([ui#3916](https://github.com/temporalio/ui/issues/3916)) |

A scenario that fails because the Web UI misbehaves stays in the suite, tagged `@finding`, with the behavior and run named above it.

| | |
|---|---|
| Web UI | `temporalio/ui:2.61.0` by default; `TEMPORAL_UI_VERSION=<tag>` for another |
| Server | `temporalio/temporal:1.11.0` (`server start-dev`, Server 1.33.0, SQLite visibility); `TEMPORAL_VERSION=<tag>` |
| Scenarios | 25, deterministic, no model calls |

## The store's data

"A day of orders" is one workflow in every state the list shows, 13 runs in all, run for real by the fixture's worker.

| Workflow | What happens | Ends |
|---|---|---|
| order-1001 | Ships | Completed |
| order-1002 | Card declined | Failed |
| order-1003 | Waits for a manager's `approve` signal | Running |
| order-1004 | Payment gateway down; retries forever | Running |
| order-1005 | Runs past a 2-second timeout | Timed Out |
| order-1006, order-1007 | Canceled; terminated as a duplicate | Canceled, Terminated |
| report-nightly | Continues as new twice | 2 Continued as New, then Completed |
| batch-77 | Ships two child orders | Completed |

Smaller datasets serve the other scenarios:

| Dataset | Holds |
|---|---|
| A quiet day, plus one order | order-1001 shipped, order-1003 waiting, and an order that is paid and waiting for the carrier, rejected by the carrier until the label fix ships, or stuck on a bug |
| A backlog of approvals | order-1101, order-1102 and order-1201, all waiting for approval |
| A nightly report schedule | A quiet day, plus "nightly-report", set to fire twelve hours from now so it never fires mid-run |

<details>
<summary>The payment ledger behind the refund and charge checks</summary>

The activities record every charge and refund in the fixture's memory (`fixture/outside-world.mjs`). A check reads that ledger through the gate, because a workflow's history can't show a double charge: a reset to the wrong point repeats the charge in a new run that replaces the old one.

</details>

<details>
<summary>The order stuck on a bug in its code</summary>

Its workflow code throws, so Temporal retries the workflow task and the order stays Running. After five failures in a row the server sets `TemporalReportedProblems`, which the Failures view queries. That takes about a minute with the server's defaults, which the fixture keeps.

</details>

## Prerequisites

- Apple Silicon macOS or ARM64 Linux with `/dev/kvm`, for the microVM.
- Node.js 22.15 or newer, and Docker with Compose.
- [Shuru](https://github.com/superhq-ai/shuru) 0.7 or newer, the microVM the browser runs in.
- The Attest session image, once per machine, after `npm install`: `bash node_modules/@sageox/attest/scripts/attest-base/build.sh --name attest-base-0-5-2`. `./example temporal-ui all` picks that image when it exists; `ATTEST_CHECKPOINT` overrides it, and `test` on its own needs `ATTEST_CHECKPOINT=attest-base-0-5-2`, or it runs on the unversioned `attest-base`.

`npm run check` needs only Node.js.

## Run it

From the repository root:

```bash
./example temporal-ui check     # type check, attest compile --strict, unit tests; no fixture
./example temporal-ui up        # pull the pinned images, start them and the gate
./example temporal-ui test      # every scenario
./example temporal-ui export    # freeze the runs of that test
./example temporal-ui down
```

Or in this directory:

```bash
npm install
npm run up
npm test                        # arguments go to attest exec
npm test -- --tag @terminate    # one scenario by its tag
npm run report                  # offline HTML report, a screenshot per step
npm run down
```

- `test` records its runs in `.attest/last-test.json` and the versions each ran against in `.attest/versions.json`; `export` names them.
- While the fixture is up, the gate listens on every interface at port 14280 (`TEMPORAL_UI_PORT`), because the microVM reaches it at this machine's LAN address.
- The gate can create namespaces and start workflows on a throwaway server. Run it on a network you trust, and `npm run down` when done.

## How the fixture works

| Piece | What it is |
|---|---|
| `fixture/compose.yaml` | Temporal's dev server and Web UI containers, on loopback ports 14282 and 14281 |
| `fixture/workflows.ts`, `activities.mjs` | The store: orders, a nightly report, a batch; each outcome chosen by its input. A canceled order refunds what it charged |
| `fixture/outside-world.mjs` | What happens outside Temporal: the payment processor's charges and refunds, and whether the label fix is deployed |
| `fixture/store.mjs` | Creates a namespace per scenario, runs the worker, seeds workflows and waits until Temporal lists each in its final state |
| `fixture/gate.mjs` | In front of the Web UI. Forwards every request unchanged, logs the UI's API calls, and adds `/__attest/` control routes |

<details>
<summary>Why the gate, and what "settled" means</summary>

- **Isolation.** `/__attest/namespace` and `/__attest/seed` give each scenario a namespace of its own, so scenarios can run side by side.
- **Settled screens.** A check reads the screen only once every API answer the page asked for has reached the browser, a second has passed, and the screen reads the same twice. The history long-poll a running workflow's page keeps open is the one exception.
- **The second witness.** `/__attest/workflow` asks the server directly, so "Temporal records order-1004 as terminated" does not trust the screen.
- **No machine details on screen.** The store's failure converter makes stack-trace paths relative to the example, and its worker and client have fixed identities instead of `<pid>@<hostname>`. Both show in the UI and its screenshots.

</details>

## Layout

| Path | What |
|---|---|
| `acceptance/features/` | One area per file |
| `acceptance/business-actions/`, `verifications/` | Step phrases mapped to driver calls and checks |
| `acceptance/drivers/web/` | One module per area; `ui.ts` holds the shared helpers and `settle` |
| `fixture/` | The fixture, the gate, and the gate's unit tests |
| `scripts/` | `run-tests.mjs` (`npm test`) and `export-run.mjs` (`npm run export`) |
| `AGENTS.md` | Working rules for people and coding agents |
