---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates an area named \"{area_name}\" on the floor \"{floor_name}\""
---

# Business Action: Create an area on a floor

Areas > Add > Create area: the name (plus a per-run tag) and the floor picked in its form.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: areas-create-an-area-on-a-floor
operations:
  - call:
      surface: web
      module: areas
      verb: createAreaOnFloor
    body:
      name: $AREA_NAME
      floor: $FLOOR_NAME
    assert:
      - expr: '.data.created == true'
        check: the area shows up in Areas
```
