---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes that range of statistics"
---

# Business Action: Delete that range of statistics

The delete-range dialog's Delete, confirmed if Home Assistant asks.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-data-delete-range
operations:
  - call:
      surface: web
      module: tools-data
      verb: deleteRange
    assert:
      - expr: '.data.deleted == true'
        check: Home Assistant deleted the range
```
