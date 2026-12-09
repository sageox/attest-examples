---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the item \"{item}\" first in the list \"{list}\""
---

# Verification: The item is first on the list

Reads the open items of the list on screen, in order: the item is first.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: todo-item-first
operations:
  - call:
      surface: web
      module: todo
      verb: firstItem
    body:
      item: $ITEM
      list: $LIST
      fresh: no
    assert:
      - expr: '.data.first == true'
        check: the item is first on the list
```
