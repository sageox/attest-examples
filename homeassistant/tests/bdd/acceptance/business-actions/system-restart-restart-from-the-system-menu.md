---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} restarts Home Assistant from the system menu"
---

# Business Action: Restart Home Assistant from the system menu

Settings > System, the power icon, "Restart Home Assistant", "Restart". Waits
for Home Assistant to go away and come back, and records what the person saw
meanwhile. Tag the scenario `@restart`.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: system-restart-restart-from-the-system-menu
operations:
  - call:
      surface: web
      module: system-restart
      verb: restartFromMenu
    assert:
      - expr: '.data.wentAway == true'
        check: Home Assistant went down after the restart was confirmed
      - expr: '.data.cameBack == true'
        check: Home Assistant came back and the page reconnected
```
