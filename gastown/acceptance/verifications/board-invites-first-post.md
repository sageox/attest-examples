---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} is invited to post the first job"
---

# Verification: The empty board asks for the first job

Reads what the board says, once settled.

**Fails when:** the board lists jobs, or no longer invites the first post when it has none.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: board-invites-first-post
operations:
  - call:
      surface: web
      module: board
      verb: listing
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.count == 0'
        check: an empty board
      - expr: '.data.says == "invites the first post"'
        check: the empty board to invite the first post
```
