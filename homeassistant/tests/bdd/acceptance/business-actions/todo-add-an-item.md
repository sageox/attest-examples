---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the item \"{item}\" to the list \"{list}\""
---

# Business Action: Add an item to a list

Types the item into the list's add field and presses the add button.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: todo-add-an-item
operations:
  - call:
      surface: web
      module: todo
      verb: addItem
    body:
      item: $ITEM
      list: $LIST
    assert:
      - expr: '.data.listed == true'
        check: the item appeared on the list
```
