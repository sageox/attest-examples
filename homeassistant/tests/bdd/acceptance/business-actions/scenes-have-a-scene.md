---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a scene named \"{scene}\" that holds the \"{light}\" at {percent}% brightness"
---

# Business Action: Have a scene that holds a light at a brightness

Sets up a saved scene written in the YAML editor: the light on at that brightness. Named on save (tagged per run). Exports the scene's editor address for a later step by another person.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: scenes-have-a-scene
operations:
  - call:
      surface: web
      module: scenes
      verb: haveScene
    body:
      scene: $SCENE
      light: $LIGHT
      percent: $PERCENT
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the scene
    exports:
      SCENE_PATH: .data.path
```
