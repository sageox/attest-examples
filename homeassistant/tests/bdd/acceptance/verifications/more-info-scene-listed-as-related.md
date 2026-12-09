---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the scene \"{scene_name}\" listed as related"
---

# Verification: The scene is listed as related

In the Related view, the scene made earlier is listed under Scenes.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: more-info-scene-listed-as-related
operations:
  - call:
      surface: web
      module: more-info
      verb: relatedListed
    body:
      kind: scene
      name: $SCENE_NAME
    assert:
      - expr: '.data.listed == true'
        check: the scene is listed under Scenes
```
