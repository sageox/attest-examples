---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves the area \"{area_name}\" above the area \"{other_area}\" in the reorder menu"
---

# Business Action: Move an area in the reorder menu

Areas > a group's menu > Reorder, then drags the area by its handle onto the top of the other and saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: areas-move-area-above
operations:
  - call:
      surface: web
      module: areas
      verb: moveAbove
    body:
      kind: area
      moved: $AREA_NAME
      other: $OTHER_AREA
    assert:
      - expr: '.data.saved == true'
        check: the reorder menu saved and closed
      - expr: '.data.inOrder == true'
        check: Home Assistant now lists the area first
```
