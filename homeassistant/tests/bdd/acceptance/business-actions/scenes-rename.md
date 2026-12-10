---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the scene \"{scene}\" to \"{name}\""
---

# Business Action: Rename a scene

Editor menu > Rename, the new name, then Save. The run's tag stays on the new name.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scenes-rename
operations:
  - call:
      surface: web
      module: scenes
      verb: rename
    body:
      scene: $SCENE
      name: $NAME
    assert:
      - expr: '.data.hadChanges == true'
        check: the editor registered the new name
      - expr: '.data.saved == true'
        check: Home Assistant saved the new name
```
