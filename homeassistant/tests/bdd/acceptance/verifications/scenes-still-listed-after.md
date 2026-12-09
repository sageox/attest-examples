---
doc-audience: human
status: validated
aliases:
  verification:
    - "the scene \"{scene}\" should still be in the scene list after the {when}"
---

# Verification: The scene is still listed after a reload or restart

Reads the scene list the page shows when it is the scene list, or opens it, and searches for the scene's exact name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scenes-still-listed-after
operations:
  - call:
      surface: web
      module: scenes
      verb: stillListed
    body:
      scene: $SCENE
    assert:
      - expr: '.data.listed == true'
        check: the scene is still listed
```
