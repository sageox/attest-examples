---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} clears the board search"
---

# Business Action: Clear the board search

Empties the board's search field.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: board-clear-search
operations:
  - call:
      surface: web
      module: board
      verb: search
    body:
      term: ""
    assert:
      - expr: '.data.search == ""'
        check: the search field is empty
```
