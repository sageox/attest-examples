---
doc-audience: human
status: validated
aliases:
  fast:
    - "the \"{first_light}\" in the room \"{first_room}\" and the \"{second_light}\" in the room \"{second_room}\" are on"
---

# Business Action: Two lights on, each in its own room

Puts each light in its room the way an owner does (the light's details >
settings > device settings > Area), then switches it on from its tile on the
Lights dashboard. Either is skipped when it already holds, so a reused
instance starts from the same place.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: light-lights-on-in-their-rooms
operations:
  - call:
      surface: web
      module: more-info
      verb: ensureRoom
    body:
      device: $FIRST_LIGHT
      room: $FIRST_ROOM
    assert:
      - expr: '.data.inRoom == true'
        check: the first light is in its room
  - call:
      surface: web
      module: more-info
      verb: ensureRoom
    body:
      device: $SECOND_LIGHT
      room: $SECOND_ROOM
    assert:
      - expr: '.data.inRoom == true'
        check: the second light is in its room
  - call:
      surface: web
      module: light
      verb: ensureOn
    body:
      light: $FIRST_LIGHT
    assert:
      - expr: '.data.on == true'
        check: the first light is on
  - call:
      surface: web
      module: light
      verb: ensureOn
    body:
      light: $SECOND_LIGHT
    assert:
      - expr: '.data.on == true'
        check: the second light is on
```
