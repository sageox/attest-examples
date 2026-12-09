---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} activates the scene \"{scene}\""
---

# Business Action: Activate a scene

Opens the scene's own dialog and presses Activate, as a dashboard tap would.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scenes-activate
operations:
  - call:
      surface: web
      module: scenes
      verb: activate
    body:
      scene: $SCENE
    assert:
      - expr: '.data.activated == true'
        check: the scene was activated
```
