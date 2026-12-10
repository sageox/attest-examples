---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} locks the \"{lock}\" again"
---

# Business Action: Lock it again

Locks the lock from its tile on Security, as the scenario found it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: security-lock-again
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
        check: the lock is locked again
```
