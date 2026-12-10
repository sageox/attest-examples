---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a to-do list named \"{list}\" with the items \"{first_done}\" and \"{second_done}\" ticked off and \"{open_item}\" not yet ticked off"
---

# Business Action: A list with some items ticked off

Creates a tagged local to-do list, adds the three items, and ticks off two of them with their checkboxes.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: todo-have-a-list-with-ticked-items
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
      item: $FIRST_DONE
      list: $LIST
    assert:
      - expr: '.data.listed == true'
        check: the first item is on the list
  - call:
      surface: web
      module: todo
      verb: addItem
    body:
      item: $SECOND_DONE
      list: $LIST
    assert:
      - expr: '.data.listed == true'
        check: the second item is on the list
  - call:
      surface: web
      module: todo
      verb: addItem
    body:
      item: $OPEN_ITEM
      list: $LIST
    assert:
      - expr: '.data.listed == true'
        check: the third item is on the list
  - call:
      surface: web
      module: todo
      verb: tickOff
    body:
      item: $FIRST_DONE
    assert:
      - expr: '.data.completed == true'
        check: the first item is ticked off
  - call:
      surface: web
      module: todo
      verb: tickOff
    body:
      item: $SECOND_DONE
    assert:
      - expr: '.data.completed == true'
        check: the second item is ticked off
```
