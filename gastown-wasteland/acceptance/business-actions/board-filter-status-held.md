---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} filters the board to \"{status}\" jobs, and the answer is held back"
---

# Business Action: Filter the board by status, answer held back

Arms the gate to hold the next `/api/wanted` request for that status, then
filters as above. Done once the gate holds the real answer: the board is
still waiting for it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: board-filter-status-held
operations:
  - call:
      surface: web
      module: board
      verb: filterStatus
    body:
      status: $STATUS
      held: true
    assert:
      - expr: '.data.held == true'
        check: the board's request for that status is held at the gate
```
