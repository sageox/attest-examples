---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} filters the board to \"{status}\" jobs"
---

# Business Action: Filter the board by status

Opens the status filter, types the status, presses Enter.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: board-filter-status
operations:
  - call:
      surface: web
      module: board
      verb: filterStatus
    body:
      status: $STATUS
      held: false
    assert:
      - expr: '.data.status == $STATUS'
        check: the filter took the status
```
