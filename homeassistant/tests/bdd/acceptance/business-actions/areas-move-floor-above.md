---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves the floor \"{floor_name}\" above the floor \"{other_floor}\" in the reorder menu"
---

# Business Action: Move a floor in the reorder menu

Areas > a group's menu > Reorder, then drags the floor by its handle onto the top of the other and saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: areas-move-floor-above
operations:
  - call:
      surface: web
      module: areas
      verb: moveAbove
    body:
      kind: floor
      moved: $FLOOR_NAME
      other: $OTHER_FLOOR
    assert:
      - expr: '.data.saved == true'
        check: the reorder menu saved and closed
      - expr: '.data.inOrder == true'
        check: Home Assistant now lists the floor first
```
