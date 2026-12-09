---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has the \"{first}\" in the room \"{first_room}\" and the \"{second}\" in the room \"{second_room}\", both on the floor \"{floor}\" and docked"
---

# Business Action: Have two vacuums in two rooms of one floor

Makes a floor and two rooms on it for this run (Settings > Areas), puts each device's room there, and sends both home. The rooms the devices were in before are noted, to put them back at the end.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-devices-on-a-floor
operations:
  - call:
      surface: web
      module: automations
      verb: devicesOnFloor
    body:
      first: $FIRST
      firstRoom: $FIRST_ROOM
      second: $SECOND
      secondRoom: $SECOND_ROOM
      floor: $FLOOR
    assert:
      - expr: '.data.ready == true'
        check: the floor, rooms and devices are in place
      - expr: '.data.docked == true'
        check: both are docked
```
