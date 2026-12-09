---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{item}\" among the completed items of the list \"{list}\""
---

# Verification: The item is under Completed

Reads the list on screen: the item sits in its Completed section.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: todo-item-completed
operations:
  - call:
      surface: web
      module: todo
      verb: itemCompleted
    body:
      item: $ITEM
      list: $LIST
    assert:
      - expr: '.data.completed == true'
        check: the item is among the completed items
```
