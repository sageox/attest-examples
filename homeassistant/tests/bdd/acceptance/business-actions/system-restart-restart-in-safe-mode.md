---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} restarts Home Assistant in safe mode"
---

# Business Action: Restart in safe mode

Settings > System, the power icon, More options, "Restart Home Assistant in
safe mode", then Restart. Passes once Home Assistant went down and its
frontend reconnected; what the person saw on the way is kept for the checks
that follow.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: system-restart-restart-in-safe-mode
operations:
  - call:
      surface: web
      module: system-restart
      verb: restartInSafeMode
    assert:
      - expr: '.data.wentAway == true'
        check: Home Assistant went down after the restart was confirmed
      - expr: '.data.cameBack == true'
        check: Home Assistant came back and its frontend reconnected
```
