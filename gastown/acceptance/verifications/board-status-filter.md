---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees the status filter on \"{status}\""
---

# Verification: The status filter shows this status

Reads the status the board's filter shows, once the board has settled.

**Fails when:** the filter shows another status.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: board-status-filter
operations:
  - call:
      surface: web
      module: board
      verb: listing
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.statusFilter == $STATUS'
        check: the status filter to show the status chosen last
```
