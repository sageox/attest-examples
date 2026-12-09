---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves how the \"{light}\" looks right now as a scene named \"{scene_name}\""
---

# Business Action: Save how something looks as a scene

Settings > Scenes > Create scene, adds the light (live edit captures how it is now) and saves under the name, tagged per run.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-create-scene
operations:
  - call:
      surface: web
      module: automations
      verb: createScene
    body:
      name: $SCENE_NAME
      entity: $LIGHT
      kind: "Light"
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the scene
```
