---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} locks the door \"{lock}\" again"
---

# Business Action: Lock the door again

Puts the shared lock back the way it was found.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-view-lock-the-door-again
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: ensureLocked
    body:
      lock: $LOCK
    assert:
      - expr: '.data.locked == true'
        check: the door is locked again
```
