---
doc-audience: human
status: validated
aliases:
  verification:
    - "the latest {count} runs of the automation \"{automation}\" should read \"{runs}\""
---

# Verification: The automation's latest runs

The run picker on the automation's traces lists each run, newest first, with what happened to it ("Finished", "Cancelled", "Stopped because ..."). The date and runtime are left out.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-latest-runs
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: latestRuns
    body:
      automation: $AUTOMATION
      count: $COUNT
      expected: $RUNS
    assert:
      - expr: '.data.matches == true'
        check: the traces list those runs, newest first
```
