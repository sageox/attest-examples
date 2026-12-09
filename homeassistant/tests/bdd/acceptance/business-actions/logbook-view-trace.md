---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} chooses the automation \"{automation_name}\" in what happened"
---

# Business Action: Go to the automation's trace

Presses View trace on the automation's row in the what-happened chain.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logbook-view-trace
operations:
  - call:
      surface: web
      module: logbook
      verb: openTraceFromChain
    body:
      automation: $AUTOMATION_NAME
    assert:
      - expr: '.data.opened == true'
        check: the automation's trace opened
```
