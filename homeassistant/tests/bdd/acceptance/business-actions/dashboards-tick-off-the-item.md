---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} marks that item as done"
---

# Business Action: Mark the item done

Opens the item that was just added and marks it completed in its editor.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-tick-off-the-item
operations:
  - call:
      surface: web
      module: dashboards
      verb: completeItem
    assert:
      - expr: '.data.completed == true'
        check: the item moved under Completed
```
