---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} activates the scene"
---

# Business Action: Activate the scene

Opens the scene's own dialog and presses Activate.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-activate-scene
operations:
  - call:
      surface: web
      module: automations
      verb: activateScene
    assert:
      - expr: '.data.activated == true'
        check: Activate was pressed
```
