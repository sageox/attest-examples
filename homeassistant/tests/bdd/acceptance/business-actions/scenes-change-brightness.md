---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the scene \"{scene}\" so it holds the \"{light}\" at {percent}% brightness"
---

# Business Action: Change a light's brightness in a scene

Opens the saved scene, switches it to YAML and sets the light's brightness there (Review Mode shows brightness only as a badge). Saving is the next step.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scenes-change-brightness
operations:
  - call:
      surface: web
      module: scenes
      verb: changeBrightness
    body:
      scene: $SCENE
      light: $LIGHT
      percent: $PERCENT
    assert:
      - expr: '.data.changed == true'
        check: the scene holds the new brightness
```
