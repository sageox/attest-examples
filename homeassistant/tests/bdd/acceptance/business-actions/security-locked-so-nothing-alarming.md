---
doc-audience: human
status: validated
aliases:
  fast:
    - "the \"{lock}\" lock is locked, so nothing is open or alarming"
---

# Business Action: Nothing open or alarming

Locks the lock from its tile on Security when it is not locked already.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: security-locked-so-nothing-alarming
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
        check: the lock is locked
```
