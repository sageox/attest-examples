---
name: ha-bdd-triage
description: Decide why a Home Assistant BDD failed (infra, driver, scenario, or Home Assistant itself) and tag a failure a re-run confirmed. Use for "why did this fail" or "is this the suite or Home Assistant".
---

# Triage a failing Home Assistant scenario

**Read the evidence, classify, act on the class.** A failure on Home Assistant
itself is never worked around. This repository is public: write down what a
run showed, never a guess about why.

## Evidence

- `npm run report <run id>` opens the report with a screenshot per step.
- Raw files: `tests/bdd/.attest/runs/<run>/scenarios/<scenario>/<persona>/web/`: `NNN-<step>.png`, `.log`, `network.jsonl`.
- Look at the last screenshot before the failure. It shows what a user would have seen.

## Classify

| Class | Tells | Do |
|---|---|---|
| **Infra** | Failed before any step: Docker, Shuru, npm, CDP timeout, Home Assistant not ready | Fix the machine; re-run with **ha-bdd-run** |
| **Infra (connection)** | Step failed with `ha-ui.connection-lost`; a step that only logged `ha-ui.reconnected` recovered and passed | Load on the VM-to-host path. Re-run; never a finding |
| **Driver** | The screen is right but the control has a new tag or text in this release | Update the verb against `home-assistant/frontend` at that tag |
| **Scenario** | A wrong assumption, e.g. the demo has no such entity, or another scenario's data leaked in | Fix the Gherkin or fixture use; make names unique |
| **Home Assistant** | The screenshot shows a user-visible failure the scenario did not cause, and a re-run from clean instances shows it again | Tag it (below). Change nothing in Home Assistant |

Rule out the first four before the fifth. A failure that does not repeat is not tagged.

## Tag a confirmed failure

- Tag the scenario `@finding` and remove `@pending`: it keeps running, last and alone (the known-failures pass of `npm test`), so every run shows whether it still fails. Do not soften the `Then` that catches it.
- Above the scenario, one short comment: the Home Assistant version, and what the failing step showed a user. Quote on-screen text exactly.
- Search upstream read-only: `gh search issues --repo home-assistant/frontend "<words>"`, then `home-assistant/core`. Cite a matching public issue by number.

## What stays out of this repository

- A cause you did not observe: no "probably", no pointer into Home Assistant's code as the culprit.
- A failure seen once, or only by hand.
- Anything security-related. Stop and tell the person you work for instead.
- Filing, commenting or opening a pull request on a Home Assistant repository: a person decides that, outside this repository.
