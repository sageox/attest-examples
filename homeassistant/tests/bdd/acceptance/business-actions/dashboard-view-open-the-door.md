---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the door \"{lock}\""
---

# Business Action: Open the door

The lock's details on the Security dashboard, Open door, confirmed if asked.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-view-open-the-door
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: openDoor
    body:
      lock: $LOCK
    assert:
      - expr: '.data.open == true'
        check: Home Assistant reports the door open
```
