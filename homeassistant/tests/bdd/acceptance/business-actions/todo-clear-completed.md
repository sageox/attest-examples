---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} clears the completed items from the list \"{list}\""
---

# Business Action: Clear the completed items

Uses the Completed section's own menu (Clear checked items) and confirms the deletion.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: todo-clear-completed
operations:
  - call:
      surface: web
      module: todo
      verb: clearCompleted
    body:
      list: $LIST
    assert:
      - expr: '.data.cleared == true'
        check: the completed items left the list
```
