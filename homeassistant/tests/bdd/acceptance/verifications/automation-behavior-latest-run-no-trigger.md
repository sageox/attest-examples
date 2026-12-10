---
doc-audience: human
status: validated
aliases:
  verification:
    - "the latest run of the automation \"{automation}\" should show that no trigger started it and no \"Triggered by\" branch ran"
---

# Verification: A run started by hand

The latest trace's graph: every trigger is drawn "not executed", and so is every **Triggered by** branch.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-latest-run-no-trigger
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: latestRunGraph
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.startedByTrigger == false'
        check: no trigger started the run
      - expr: '.data.branchTaken == false'
        check: no "Triggered by" branch ran
```
