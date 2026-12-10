---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the items \"{first_item}\" and \"{second_item}\" to the list \"{list}\""
---

# Business Action: Add two items to a list

Types each item into the list's add field and presses the add button, waiting for each to appear on the list.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: todo-add-two-items
operations:
  - call:
      surface: web
      module: todo
      verb: addItem
    body:
      item: $FIRST_ITEM
      list: $LIST
    assert:
      - expr: '.data.listed == true'
        check: the first item appeared on the list
  - call:
      surface: web
      module: todo
      verb: addItem
    body:
      item: $SECOND_ITEM
      list: $LIST
    assert:
      - expr: '.data.listed == true'
        check: the second item appeared on the list
```
