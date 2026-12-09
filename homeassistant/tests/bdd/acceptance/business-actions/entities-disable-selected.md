---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} disables the selected entities together"
---

# Business Action: Disable the selected entities

The selection toolbar's Action menu > Disable selected, then confirm.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-disable-selected
operations:
  - call:
      surface: web
      module: entities
      verb: disableSelected
    assert:
      - expr: '.data.confirmed == true'
        check: Home Assistant asked to confirm disabling them, and it was confirmed
```
