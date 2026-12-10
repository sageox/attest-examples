---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a scene named \"{scene}\" with the \"{light}\" {state}"
---

# Business Action: Write a new scene

Scenes > Create scene, then the scene written in the YAML editor: the light on or off. Saving and naming is the next step.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scenes-create
operations:
  - call:
      surface: web
      module: scenes
      verb: createHolding
    body:
      scene: $SCENE
      light: $LIGHT
      state: $STATE
    assert:
      - expr: '.data.written == true'
        check: the new scene holds the light
```
