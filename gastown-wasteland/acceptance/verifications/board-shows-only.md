---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees only \"{title}\" on the board"
---

# Verification: The board lists exactly this job

Waits until every answer the board asked the server for has reached the
browser, the last one a second ago, and the list reads the same twice. Then
reads the titles listed.

**Fails when:** any other job is listed, or this one is missing, once the board has settled.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: board-shows-only
operations:
  - call:
      surface: web
      module: board
      verb: listing
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.jobs == $TITLE'
        check: only this job listed once every answer arrived
```
