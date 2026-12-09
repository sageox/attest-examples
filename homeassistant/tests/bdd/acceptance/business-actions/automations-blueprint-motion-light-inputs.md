---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has it watch the \"{sensor}\" motion sensor and light the \"{light}\""
---

# Business Action: Fill in the motion light blueprint

Picks the motion sensor and the light the Motion-activated Light blueprint asks for.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-blueprint-motion-light-inputs
operations:
  - call:
      surface: web
      module: automations
      verb: blueprintEntity
    body:
      name: $SENSOR
      kind: "Binary sensor"
    assert:
      - expr: '.data.chosen == true'
        check: the motion sensor is chosen
  - call:
      surface: web
      module: automations
      verb: blueprintTarget
    body:
      name: $LIGHT
      kind: "Light"
    assert:
      - expr: '.data.chosen == true'
        check: the light is chosen
```
