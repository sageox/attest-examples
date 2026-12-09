---
doc-audience: human
status: validated
aliases:
  verification:
    - "the latest run of the automation \"{automation}\" should show it started from the trigger \"{trigger_id}\" and took its branch"
---

# Verification: A run started by its first trigger

The latest trace's graph: the first trigger "executed" and its **Triggered by** branch "executed", the others not; the trigger shown first carries that ID in its config.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-latest-run-trigger-id
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: latestRunGraph
    body:
      automation: $AUTOMATION
      triggerId: $TRIGGER_ID
    assert:
      - expr: '.data.firstTriggerStarted == true'
        check: the first trigger started the run
      - expr: '.data.firstBranchTaken == true'
        check: the branch for that trigger ran, and no other
      - expr: '.data.showsTriggerId == true'
        check: the trace shows the trigger ID
```
