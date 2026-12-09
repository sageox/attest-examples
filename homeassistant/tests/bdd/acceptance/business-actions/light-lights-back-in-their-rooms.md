---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the \"{first_light}\" and the \"{second_light}\" back in the rooms they were in"
---

# Business Action: Put the lights back in their rooms

Undoes the room changes this scenario made: each light's device goes back to the room it was in before (no room, for the demo lights), through the same device settings. Rooms on shared devices are state every other scenario reads.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: light-lights-back-in-their-rooms
operations:
  - call:
      surface: web
      module: more-info
      verb: restoreRoom
    body:
      device: $FIRST_LIGHT
    assert:
      - expr: '.data.restored == true'
        check: the first light is back in the room it was in
  - call:
      surface: web
      module: more-info
      verb: restoreRoom
    body:
      device: $SECOND_LIGHT
    assert:
      - expr: '.data.restored == true'
        check: the second light is back in the room it was in
```
