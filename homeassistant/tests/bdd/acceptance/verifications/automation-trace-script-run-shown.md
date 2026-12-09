---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the trace of that exact run of the script"
---

# Verification: The script's run is shown

The script's Traces page shows the run the link named (its run id), drawn as a graph.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-trace-script-run-shown
operations:
  - call:
      surface: web
      module: automations
      verb: scriptRunShown
    assert:
      - expr: '.data.sameRun == true'
        check: it is the run the automation started, not just any run
      - expr: '.data.drawn == true'
        check: the script run is drawn
```
