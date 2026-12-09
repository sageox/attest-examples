---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a scene named \"{scene}\" that holds the \"{light}\" at {percent}% brightness and the \"{other}\" off"
---

# Business Action: Have a scene that holds one light at a brightness and another off

Sets up a saved scene written in the YAML editor: the first light on at that brightness, the second off. Named on save (tagged per run). Notes what the visual editor shows for a later before-and-after comparison.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: scenes-have-a-scene-with-two-lights
operations:
  - call:
      surface: web
      module: scenes
      verb: haveScene
    body:
      scene: $SCENE
      light: $LIGHT
      percent: $PERCENT
      other: $OTHER
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the scene
    exports:
      SCENE_PATH: .data.path
```
