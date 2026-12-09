---
doc-audience: human
status: validated
aliases:
  verification:
    - "the item \"{item}\" should still be on the list \"{list}\" after the restart"
---

# Verification: The item is still on the list after a restart

Opens the list afresh after Home Assistant came back and looks for the item, still open.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: todo-item-still-on-list
operations:
  - call:
      surface: web
      module: todo
      verb: itemOnList
    body:
      item: $ITEM
      list: $LIST
    assert:
      - expr: '.data.listed == true'
        check: the item survived the restart
      - expr: '.data.open == true'
        check: the item is still waiting to be done
```
