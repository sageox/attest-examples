---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} restarts Home Assistant to leave safe mode"
---

# Business Action: Restart to leave safe mode

A normal restart (Settings > System, the power icon, Restart Home Assistant)
after closing the safe mode notice that opens on every page in safe mode.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: system-restart-leave-safe-mode
operations:
  - call:
      surface: web
      module: system-restart
      verb: restartToLeaveSafeMode
    assert:
      - expr: '.data.cameBack == true'
        check: Home Assistant came back and its frontend reconnected
      - expr: '.data.safeModeAfter == false'
        check: Home Assistant started normally, not in safe mode
```
