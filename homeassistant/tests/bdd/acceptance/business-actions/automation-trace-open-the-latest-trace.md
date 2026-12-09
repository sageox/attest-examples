---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the latest trace of the automation"
---

# Business Action: Open the latest trace

The automation's Traces page, which opens on its latest run.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-trace-open-the-latest-trace
operations:
  - call:
      surface: web
      module: automations
      verb: openLatestTrace
    assert:
      - expr: '.data.opened == true'
        check: the latest run of the automation is showing
```
