---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the scene \"{scene}\" in the scene list"
---

# Verification: The scene is in the scene list

Opens Scenes fresh and searches for the scene's exact name (with this run's tag).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scenes-listed
operations:
  - call:
      surface: web
      module: scenes
      verb: isListed
    body:
      scene: $SCENE
    assert:
      - expr: '.data.listed == true'
        check: the scene is listed under its name
```
