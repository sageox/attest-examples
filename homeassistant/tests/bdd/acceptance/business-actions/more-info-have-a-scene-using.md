---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a scene named \"{scene_name}\" that uses the \"{device}\""
---

# Business Action: A scene that includes the device

A new scene (Scenes > Create scene) holding the light as it is now, saved under the name with a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: more-info-have-a-scene-using
operations:
  - call:
      surface: web
      module: automations
      verb: createScene
    body:
      name: $SCENE_NAME
      entity: $DEVICE
      kind: "Light"
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the scene
```
