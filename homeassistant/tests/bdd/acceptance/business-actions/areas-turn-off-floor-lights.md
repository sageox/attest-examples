---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns off the lights on the floor \"{floor_name}\""
---

# Business Action: Turn off the lights on a floor

One action for the whole floor, from Settings > Tools > Actions (YAML): `light.turn_off` targeting the floor.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: areas-turn-off-floor-lights
operations:
  - call:
      surface: web
      module: areas
      verb: turnOffFloorLights
    body:
      floor: $FLOOR_NAME
    assert:
      - expr: '.data.performed == true'
        check: Home Assistant accepted the action
```
