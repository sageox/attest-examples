---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the scene \"{scene}\" in the scene list"
---

# Verification: The scene is not in the scene list

Opens Scenes fresh and searches for the name; for a renamed scene, the name it had before.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scenes-not-listed
operations:
  - call:
      surface: web
      module: scenes
      verb: isNotListed
    body:
      scene: $SCENE
    assert:
      - expr: '.data.listed == false'
        check: no scene by that name is listed
```
