---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves the item \"{item}\" above the item \"{above}\""
---

# Business Action: Move an item above another

Turns on reorder mode from the list's menu, drags the item by its handle onto the other item, and leaves reorder mode.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: todo-move-item-above
operations:
  - call:
      surface: web
      module: todo
      verb: moveAbove
    body:
      item: $ITEM
      above: $ABOVE
    assert:
      - expr: '.data.moved == true'
        check: the item now sits above the other
```
