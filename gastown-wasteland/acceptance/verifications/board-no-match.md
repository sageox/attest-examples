---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} is told that no job matches the search"
---

# Verification: The board says no job matches the search

Reads what the board says, once settled. A message that speaks of a match
or of the search counts; the wording is Wasteland's to choose.

**Fails when:** the board says something else, such as inviting the first post on a board that has jobs.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: board-no-match
operations:
  - call:
      surface: web
      module: board
      verb: listing
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.count == 0'
        check: no job listed for a term no job contains
      - expr: '.data.says == "says no job matches the search"'
        check: the board to say no job matches the search
```
