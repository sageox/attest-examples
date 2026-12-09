---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a floor \"{floor}\" with the areas \"{first_area}\" and \"{second_area}\" and the \"{light}\" in the first"
---

# Business Action: Make a floor with two areas

Creates the floor, two areas on it, and puts the light's device in the first area.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-floor-with-areas
operations:
  - call:
      surface: web
      module: organizing
      verb: floorWithAreas
    body:
      floor: $FLOOR
      first_area: $FIRST_AREA
      second_area: $SECOND_AREA
      light: $LIGHT
    assert:
      - expr: '.data.ready == true'
        check: "the light did not land in the area"
```
