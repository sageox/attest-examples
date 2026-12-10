---
doc-audience: human
status: validated
aliases:
  fast:
    - "the \"{lock}\" lock is locked and the \"{cover}\" is closed"
---

# Business Action: The house is locked up

Locks the lock and closes the door from their tiles on the Security
dashboard, skipping either when it already holds.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: security-locked-and-closed
operations:
  - call:
      surface: web
      module: security
      verb: ensureLock
    body:
      lock: $LOCK
      state: Locked
    assert:
      - expr: '.data.matches == true'
        check: the lock is locked before the scenario starts
  - call:
      surface: web
      module: security
      verb: ensureClosed
    body:
      cover: $COVER
    assert:
      - expr: '.data.closed == true'
        check: the door is closed before the scenario starts
```
