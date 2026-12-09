---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a to-do list named \"{list}\""
---

# Business Action: Have a to-do list

Creates a local to-do list (To-do lists > Create list) with a per-run tag on its name, so concurrent and earlier runs never share it.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: todo-have-a-list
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
```
