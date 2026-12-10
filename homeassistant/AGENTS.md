# AGENTS.md

**This example turns Home Assistant workflows into deterministic BDD scenarios that run against disposable Home Assistant instances.** Read [README.md](README.md) first, then the [Attest docs](https://github.com/sageox/attest). Everything here is public: read "What may be written here" before adding a comment about Home Assistant's behavior.

## Adding a scenario: the loop

1. Pick something a Home Assistant user comes to do: a flow from its user docs, a release-note headline, or a fixed upstream issue to replay.
2. Write the Gherkin in the user's words: what they want, never which button.
3. Reuse an existing step phrase before writing a new business action or verification.
4. Add or extend a verb in the driver module for that HA area.
5. Prove it: `npm run check`, then a real run.

```bash
npm run up && npm test -- tests/bdd/acceptance/features/<area>/<file>.feature
npm run report                       # read the screenshots, not just the verdict
```

## Layers

| Layer | Owns | Rule |
|---|---|---|
| `features/<area>/*.feature` | Customer intent | Data a step needs is a quoted capture: `named "Porch light"` |
| `business-actions/`, `verifications/` | Phrase → verb call + assertions | Every `check` says what a failure means to the user |
| `drivers/web/<area>.ts` | HA screens and controls | One module per HA area; verbs return plain facts, never input values |
| `executors/ha-ui.ts` | Trusted input through shadow DOM | Change only to add a capability every area needs |

## Fixture slots

| Slot | Given phrase | Allowed |
|---|---|---|
| `fresh` | "is visiting a Home Assistant that nobody has set up yet" | Read-only. Never onboard it. |
| `onboarding` | "has just installed Home Assistant" | Journeys that complete onboarding. Each holds its own never-set-up instance, recycled afterwards |
| `ready` | "is signed in to a Home Assistant with demo devices" | Everything else. Each running scenario holds one of the `ready` instances; the next scenario on it sees what this one left |
| `ready`, as Casey | "Casey is signed in as a household member without admin rights" | Non-admin intents. Casey is one shared account: never change Casey's own password, name or 2FA |
| `supervised` | "Jordan is signed in to Home Assistant OS" | Supervisor features (apps, storage, hardware, OS backups and updates) on one Home Assistant OS VM, `scripts/haos.sh up`; not pooled, no demo devices. Tag `@supervised`; give each scenario its own app, mount or repository |

Shared steps exist once, in `common-*.md`. Reuse them verbatim; never redefine them:

- reload the page; `opens <Screen>`;
- `Home Assistant restarts`: tag the scenario `@restart`, and `npm test` runs it alone after the parallel pass;
- `should be kept out of <Screen> and returned to their dashboard`;
- `the "<device>" should be <state> in Home Assistant`.

Scenarios run concurrently and share `ready`. Make anything you create unique per run, like `pasteNamed` does, and assert on that exact thing.

## Driving HA's UI

- HA is Lit web components inside nested shadow roots. Attest's built-in `click`/`fill` resolve in the main document only, so they cannot reach HA controls.
- Use the helpers exported from `drivers/web/home.ts`: `target`, `press`, `type`, `paste`, `waitFor`, `read`, `goto`, `waitForPath`.
- Prefer `target('ha-button', { text: 'Save', within: 'ha-automation-editor' })` over deep CSS chains. `within` scopes the search to a component.

<details>
<summary>Invariants that keep a regression replay honest</summary>

- **Never click with JavaScript.** `read()` projections are for reading. A scripted `element.click()` fires on disabled controls a person cannot press, which turns real regressions green.
- **Assert the outcome, and name the regression.** A fixed release may skip a step entirely (no dialog at all). Branch in the verb, report what happened as data, and let the L2 assertion judge.
- **Deterministic first.** No `act` or `extract` unless a control truly cannot be targeted; they cost tokens and vary between runs.
- **Waits use `waitFor(target)`, never sleeps.** It also captures the screenshot that becomes the step's evidence.

</details>

<details>
<summary>Attest traps hit while writing the suite (on an earlier release; not re-checked on 0.2.0)</summary>

- **Helper code must live in a module that exports `verbs`.** Only discovered driver modules are bundled into the session VM; a helper-only file (`_lib/`, `_*.ts`) is skipped and its importers fail to load.
- **Driver verbs cannot read session env.** Only executors can (`resources.env`). Slot URLs and owner credentials therefore resolve inside `ha-ui`.
- **Persona `defaults` do not bind at dispatch.** `$NAME` in a body fails with "missing substitution variable". Put the value in the step as a quoted capture.
- **The built-in `waitFor` misses many HA component hosts.** Its visibility test reports them hidden. Use the `ha-ui` wait.

</details>

## Skills for this repo

| Skill | Use it to |
|---|---|
| `ha-bdd-author` | Write a new customer-intent scenario, Gherkin to driver verb |
| `ha-bdd-run` | Run the suite on one HA release and report (cheapest model) |
| `ha-bdd-triage` | Classify a failure, and tag one a run confirmed as `@finding` |
| `ha-bdd-regression` | Replay a fixed Home Assistant issue on the release that had it and the one that fixed it |
| `ha-bdd-publish` | Freeze every run of a test and publish them to SageOx |

## Home Assistant is never modified

- No patches to core or frontend, and nothing added to make a scenario pass. The images are unmodified; what the suite adds (demo config, one dashboard card, one deliberately failing example integration) is content a scenario installs the way a person would.
- A scenario that fails on Home Assistant itself, and failed again when re-run, stays in, tagged `@finding` (not `@pending`). `npm test` runs those last, alone, as known failures.

## What may be written here

This repository is public, and Home Assistant is someone else's product.

- **Write what a run showed, never why you think it happened.** The comment above a `@finding` scenario names the Home Assistant version and what the failing step showed a user. No guessed cause, no pointer into Home Assistant's code as the culprit.
- **An unconfirmed suspicion does not go in at all**: not in a comment, a scenario title, a commit message or a PR. Re-run first.
- **Regressions cite the public upstream issue** and the releases its fix names.
- Reporting anything to Home Assistant is a person's decision, made outside this repository.

## Regressions

- Tag `@regression @<repo>-<issue>`, for example `@frontend-52987`.
- Comment the broken and fixed Core versions above the scenario, with the fixing PR.
- Prove both directions before calling it done: red on the broken tag, green on the fixed one.

```bash
HA_VERSION=<broken> npm run ha:reset && npm test -- --tag @<repo>-<issue>
HA_VERSION=<fixed>  npm run ha:reset && npm test -- --tag @<repo>-<issue>
```

## Credentials and data

- No credentials in the corpus. The `ready` owner is generated per run; `typeFromEnv` types it without the value entering driver code.
- A password a verb generates is registered with `ctx.exportPrivate` before it is typed, so every output masks it.
- Personas are synthetic (Riley, Morgan, Jordan). Never use a real person's name, address or home data.

## Done means

- A run report you produced shows the scenario passed. Name the run id when you report it.
- A scenario you could not run is reported as not run, with the reason. Never as passed.
- Do not commit, push or open PRs unless the human asks.
