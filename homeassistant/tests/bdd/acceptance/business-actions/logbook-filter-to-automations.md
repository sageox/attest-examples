---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} filters Activity to what automations did"
---

# Business Action: Show only what automations did

Opens Activity, then the sources pane's "Triggered by" filter, and ticks Automations.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logbook-filter-to-automations
operations:
  - call:
      surface: web
      module: logbook
      verb: filterToAutomations
    assert:
      - expr: '.data.filtered == true'
        check: Activity narrowed down to what automations did
```
