---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} ticks off the item \"{item}\""
---

# Business Action: Tick off an item

Presses the checkbox beside the item on the list on screen, then waits for it to move under Completed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: todo-tick-off
operations:
  - call:
      surface: web
      module: todo
      verb: tickOff
    body:
      item: $ITEM
    assert:
      - expr: '.data.completed == true'
        check: the item moved under Completed
```
