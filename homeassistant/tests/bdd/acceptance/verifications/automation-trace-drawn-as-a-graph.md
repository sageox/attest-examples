---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the automation's trace drawn as a step-by-step graph"
---

# Verification: The trace is drawn as a graph

The run is drawn as a graph of its steps, and nothing on the page says "Unknown entity".

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-trace-drawn-as-a-graph
operations:
  - call:
      surface: web
      module: automations
      verb: traceGraph
    assert:
      - expr: '.data.steps != 0'
        check: the trace graph drew the steps of the run
      - expr: '.data.unknownEntity == false'
        check: no step is shown as an unknown entity
```
