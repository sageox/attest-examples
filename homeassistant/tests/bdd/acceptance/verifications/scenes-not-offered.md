---
doc-audience: human
status: validated
aliases:
  verification:
    - "the scene \"{scene}\" should no longer be offered when {persona} picks a scene for an automation"
---

# Verification: An automation can no longer pick the scene

A new automation, Add action, and a search for the scene's exact name. Passes when Home Assistant says it found nothing for that name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scenes-not-offered
operations:
  - call:
      surface: web
      module: scenes
      verb: offered
    body:
      scene: $SCENE
    assert:
      - expr: '.data.searched == true'
        check: the automation editor answered the search
      - expr: '.data.offered == false'
        check: the deleted scene is not offered
```
