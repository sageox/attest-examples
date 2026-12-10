---
doc-audience: human
status: validated
aliases:
  verification:
    - "the item \"{item}\" should still be ticked off after the restart"
---

# Verification: The item is still ticked off after a restart

Opens the list the scenario is using afresh after Home Assistant came back: the item is there and completed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: todo-item-still-ticked-off
operations:
  - call:
      surface: web
      module: todo
      verb: lastListItem
    body:
      item: $ITEM
    assert:
      - expr: '.data.listed == true'
        check: the item survived the restart
      - expr: '.data.completed == true'
        check: the item is still ticked off
```
