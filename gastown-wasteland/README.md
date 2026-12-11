# Gas Town: Wasteland example

**Six Wasteland bugs across five everyday journeys ([gastownhall/wasteland](https://github.com/gastownhall/wasteland), the Gas Town wanted board), run by [Attest](https://www.npmjs.com/package/@sageox/attest) in a real browser against Wasteland's own e2e servers, built from a pinned commit.** Each `@bug` scenario states what a user should get, beside a `@control` that differs in one thing and passes.

This example is not affiliated with, endorsed by or sponsored by Gas Town Hall or the Wasteland project. It builds and drives Wasteland unmodified.

```mermaid
flowchart LR
    F["Scenario<br/>(plain language)"] --> A["attest exec"]
    A --> VM["microVM<br/>real Chromium"]
    VM -->|"http://host-LAN-IP:14180"| G["gate<br/>fixture/gate.mjs"]
    G --> W["test/e2e/webserver<br/>Wasteland's web UI"]
    W --> H["test/e2e/hostedapi<br/>hosted auth + DoltHub double"]
    A --> R["Run report<br/>screenshot per step"]
```

## What it tests

[BUGS.md](BUGS.md) has each pair, what it shows on the pinned revision, and the evidence. In short: all six reproduce. Every control passes, and every `@bug` scenario fails at the check that names its bug, after every earlier step passed.

| # | Journey | `@control` | `@bug` |
|---|---|---|---|
| 1 | Edit a description | Replace it on a job not merged yet, reload: the new text stays | Clear it, reload: it stays empty |
| 2 | Switch status filters | Open, then Claimed, each after the last has loaded | Claimed while the Open answer is still on its way |
| 3 | Keep keyboard selection | J to the second job, Enter at once: it opens | J to the second job, the board refreshes on its own, Enter: it opens |
| 4 | Clear a profile search | Look up Alice, then clear: blank, no one listed | Clear while the lookup is still on its way: blank, no one listed |
| 5 | Search a populated board | A board with no jobs invites the first post | A search that finds nothing says so, and clearing it brings the job back |
| 6 | Edit a job already on the board | Control 1 | Replace the description of a job already merged, reload: the new text stays |

| | |
|---|---|
| Wasteland | `d5d969ec5be2579af2dc59e705bb9669bd695421` by default; `WASTELAND_REF=<sha>` or `WASTELAND_SRC=<checkout>` for another |
| Scenarios | 11: 5 `@control`, 6 `@bug`, all deterministic, no model calls |
| One run | about 3 minutes, one scenario at a time; the keyboard pair waits for the board's own 30-second refresh |

## Prerequisites

- Apple Silicon macOS or ARM64 Linux with `/dev/kvm`, for the microVM.
- Node.js 22.15 or newer.
- To build Wasteland: Git, Go 1.26 or newer, [Bun](https://bun.sh) and [Dolt](https://docs.dolthub.com) (its DoltHub double runs `dolt`).
- [Shuru](https://github.com/superhq-ai/shuru) 0.7 or newer, the microVM the browser runs in.
- The Attest session image, once per machine, after `npm install`: `bash node_modules/@sageox/attest/scripts/attest-base/build.sh`. If another project on the machine needs an older `attest-base`, build this one under another name (`--name attest-base-0-3-0`). The repository’s `./example gastown-wasteland all` picks that versioned image when available, otherwise it uses `attest-base`. Set `ATTEST_CHECKPOINT` to override the choice or to use a named image with a standalone test.

`npm run check` needs only Node.js.

## Run it

From the repository root:

```bash
./example gastown-wasteland check       # type check, attest compile --strict, unit tests; no fixture
./example gastown-wasteland up          # clone and build Wasteland once (about a minute), start it
./example gastown-wasteland test        # the eleven scenarios; on the baseline 5 pass and 6 fail (BUGS.md)
./example gastown-wasteland export      # freeze the runs of that test
./example gastown-wasteland down
```

Or in this directory, which also works copied out on its own:

```bash
npm install
npm run up
npm test                          # arguments go to attest exec
npm test -- --tag @control        # the five controls, which pass on the baseline
npm test -- --tag @status-filter  # one pair
npm run report                    # offline HTML report, a screenshot per step
npm run down
```

To try a fix, build your checkout instead of the pinned commit, as it is on disk, and run the same scenarios unchanged:

```bash
npm run down && WASTELAND_SRC=~/src/wasteland npm run up && npm test
```

- `test` records the runs it produced in `.attest/last-test.json`, and the Wasteland revision each ran against in `.attest/revisions.json`; `export` freezes those runs and names that revision. A checkout with uncommitted changes is recorded as `<sha>+local-changes`.
- While the fixture is up, the gate listens on every interface at port 14180 (`GASTOWN_PORT`), because the microVM reaches it at this machine's LAN address. It can mint sessions for the test actors of a throwaway Wasteland. Run it on a network you trust, and `npm run down` when done.

## How the fixture works

| Piece | What it is |
|---|---|
| `fixture/fixture.mjs` | `up`, `down`, `status`. Clones the pinned commit into `.gastown/src/`, builds `web/` with Bun and `test/e2e/hostedapi` and `test/e2e/webserver` with Go, then starts the web server and the gate. |
| `test/e2e/webserver` | Wasteland's own: serves the built web UI and passes `/api` to the hosted API. |
| `test/e2e/hostedapi` | Wasteland's own: the hosted-mode API, auth service double and DoltHub double its Playwright suite uses. Actors `alice`, `bob`, `charlie`, each with a fork, in PR mode. |
| `fixture/gate.mjs` | Added by this example, in front of the web server. Forwards every request unchanged, and adds `/__attest/` control routes. |

What the gate adds, and why:

- **A fresh fixture per scenario.** Every scenario starts with a reset, and the gate answers it by starting a new hosted API process. The hosted API keeps a 30-second read cache that its own `/__test/reset` does not clear, so without this a board listed in one scenario could be served in the next.
- **Sign-in.** `/__attest/sign-in?as=bob` asks the hosted API's `/__test/session` for Bob's session cookies, the same ones Wasteland's Playwright suite injects, sets them, and stores the active wasteland in `localStorage` as the app does after DoltHub sign-in.
- **Holding an answer back.** A scenario arms a hold on one request (`GET /api/wanted?status=open`). The gate sends that request to Wasteland at once and keeps the real answer until the scenario releases it, so an earlier answer can arrive last. It records when each answer was received, held, released and handed to the browser; every check that something is absent waits until all answers are handed over, a second has passed, and the screen reads the same twice.
- **The profile lookup.** Wasteland's hosted API answers `/api/profile?q=` from the real `hop/the-pile` database on DoltHub, which the e2e servers do not replace. The gate answers it from the fixture's own profiles instead, in the same shape (`[{"handle", "display_name"}]`). Scenario 4 is about what the page does with an answer that arrives late, not about the answer.

## Layout

| Path | What |
|---|---|
| `acceptance/features/` | A pair per file, and `edit-on-main.feature`, whose control is in `edit-description.feature` |
| `acceptance/business-actions/`, `verifications/` | Step phrases mapped to driver calls and checks |
| `acceptance/drivers/web/` | Board, job, profile search, the fixture Givens; `ui.ts` holds the shared helpers and `settle` |
| `fixture/` | The fixture, the gate, and the gate's unit tests |
| `scripts/` | `run-tests.mjs` (`npm test`) and `export-run.mjs` (`npm run export`) |
| `attest.server.ts` | The Attest app: web and REST executors, Shuru sessions |
| `AGENTS.md` | Working rules for people and coding agents |
