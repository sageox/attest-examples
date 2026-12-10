---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a scene named \"{scene}\" that captures the \"{light}\" and the \"{other}\" as they are right now"
---

# Business Action: Capture lights in a new scene

Scenes > Create scene opens Live Edit; each light added is captured exactly as it is right now. Saving and naming is the next step.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scenes-capture
operations:
  - call:
      surface: web
      module: scenes
      verb: capture
    body:
      scene: $SCENE
      light: $LIGHT
      other: $OTHER
    assert:
      - expr: '.data.captured == true'
        check: both lights are in the new scene
```
