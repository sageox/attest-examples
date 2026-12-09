---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Action history in Tools"
---

# Business Action: Open Action history

Settings > Tools > Action history.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-data-open-action-history
operations:
  - call:
      surface: web
      module: tools-data
      verb: openActionHistory
    assert:
      - expr: '.data.opened == true'
        check: Action history opened
```
