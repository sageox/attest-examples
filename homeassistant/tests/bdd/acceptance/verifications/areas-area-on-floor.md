---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the area \"{area_name}\" on the floor \"{floor_name}\" in the areas list"
---

# Verification: The area is under its floor

A fresh load of Areas draws the area in its floor's block.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: areas-area-on-floor
operations:
  - call:
      surface: web
      module: areas
      verb: areaOnFloorListed
    body:
      area: $AREA_NAME
      floor: $FLOOR_NAME
    assert:
      - expr: '.data.listed == true'
        check: the area is listed
      - expr: '.data.onFloor == true'
        check: the area sits under the floor it was put on
```
