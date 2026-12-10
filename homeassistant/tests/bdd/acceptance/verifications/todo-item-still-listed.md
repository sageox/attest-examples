---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still see \"{item}\" in the list \"{list}\""
---

# Verification: An open item is still on the list

Opens the list afresh and finds the item, still open.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: todo-item-still-listed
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
        check: the item is still on the list
      - expr: '.data.open == true'
        check: the item is still waiting to be done
```
