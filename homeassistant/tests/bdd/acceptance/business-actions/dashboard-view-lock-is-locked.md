---
doc-audience: human
status: validated
aliases:
  fast:
    - "the door \"{lock}\" is locked"
---

# Business Action: The door is locked

Makes sure the lock starts the scenario locked (other scenarios share it), through its controls on the Security dashboard.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-view-lock-is-locked
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: ensureLocked
    body:
      lock: $LOCK
    assert:
      - expr: '.data.locked == true'
        check: the door is locked before the scenario starts
```
