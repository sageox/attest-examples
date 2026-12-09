---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} tries to open the scene \"{scene}\""
---

# Business Action: Try to open a scene

Opens the scene's editor at its address, as a bookmark or a shared link would, and waits for Home Assistant to draw it or refuse. The address comes from the step that made the scene (`SCENE_PATH`).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scenes-try-to-open
operations:
  - call:
      surface: web
      module: scenes
      verb: tryToOpen
    body:
      scene: $SCENE
      path: $SCENE_PATH
    assert:
      - expr: '.data.outcome != "nothing"'
        check: Home Assistant answered by showing the scene or by refusing it
      - expr: '.data.adminWasRefused == false'
        check: an administrator was let into the scene
```
