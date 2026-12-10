---
doc-audience: human
status: validated
aliases:
  verification:
    - "that item should still be marked done when {persona} reloads the list"
---

# Verification: The item stays done after a reload

Reopens the list and finds the item added in this scenario under Completed,
and not also still open.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-item-stays-done
operations:
  - call:
      surface: web
      module: dashboards
      verb: listAfterReload
    assert:
      - expr: '.data.completed == true'
        check: the item is still marked done after a reload
      - expr: '.data.active == false'
        check: the item is not also still on the open part of the list
```
