---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a to-do list named \"{list}\""
---

# Business Action: Create a to-do list

To-do lists > Create list > Local to-do, named as asked (plus a per-run tag), then opened.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: todo-create-a-list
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
      - expr: '.data.opened == true'
        check: the new list opened
```
