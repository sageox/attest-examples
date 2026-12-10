---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} locks the \"{lock}\""
---

# Business Action: Lock a door

Opens the lock's details from the dashboard that is open, uses its lock
switch, and waits until the door reads Locked (the demo lock passes through
Locking first).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-lock-a-door
operations:
  - call:
      surface: web
      module: dashboards
      verb: lock
    body:
      lock: $LOCK
    assert:
      - expr: '.data.state == "Locked"'
        check: the door reads Locked after the owner locked it
```
