---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the scene \"{scene}\""
---

# Business Action: Delete a scene

Editor menu > Delete, then confirm. Home Assistant returns to the scene list.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scenes-delete
operations:
  - call:
      surface: web
      module: scenes
      verb: remove
    body:
      scene: $SCENE
    assert:
      - expr: '.data.removed == true'
        check: Home Assistant deleted the scene and went back to the list
```
