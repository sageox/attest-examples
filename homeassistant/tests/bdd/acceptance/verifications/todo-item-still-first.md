---
doc-audience: human
status: validated
aliases:
  verification:
    - "the item \"{item}\" should still be first on the list \"{list}\" after the restart"
---

# Verification: The item is still first after a restart

Opens the list afresh after Home Assistant came back: the item is still first.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: todo-item-still-first
operations:
  - call:
      surface: web
      module: todo
      verb: firstItem
    body:
      item: $ITEM
      list: $LIST
      fresh: yes
    assert:
      - expr: '.data.first == true'
        check: the new order survived the restart
```
