---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a to-do list named \"{list}\" with the items \"{first}\", \"{second}\" and \"{third}\""
---

# Business Action: A list with three items

Creates a tagged local to-do list and adds the three items in that order.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: todo-have-a-list-with-three-items
operations:
  - call:
      surface: web
      module: todo
      verb: createList
    body:
      name: $LIST
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the to-do list
  - call:
      surface: web
      module: todo
      verb: addItem
    body:
      item: $FIRST
      list: $LIST
    assert:
      - expr: '.data.listed == true'
        check: the first item is on the list
  - call:
      surface: web
      module: todo
      verb: addItem
    body:
      item: $SECOND
      list: $LIST
    assert:
      - expr: '.data.listed == true'
        check: the second item is on the list
  - call:
      surface: web
      module: todo
      verb: addItem
    body:
      item: $THIRD
      list: $LIST
    assert:
      - expr: '.data.listed == true'
        check: the third item is on the list
```
