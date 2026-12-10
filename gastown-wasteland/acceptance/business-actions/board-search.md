---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} searches the board for \"{term}\""
---

# Business Action: Search the board

Types the term into the board's search field.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: board-search
operations:
  - call:
      surface: web
      module: board
      verb: search
    body:
      term: $TERM
    assert:
      - expr: '.data.search == $TERM'
        check: the search field took the term
```
