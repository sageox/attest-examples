---
doc-audience: human
status: validated
aliases:
  fast:
    - "the room \"{room}\" has the motion sensors \"{first}\" and \"{second}\" and the lamp \"{lamp}\""
---

# Business Action: A room with two motion sensors and a lamp

All three are this run's own, tagged per run: the motion sensors are Template binary sensors (motion, always detecting), the lamp a Toggle helper; each is put in the room from its own settings. The demo has one motion sensor and no room with two.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: history-room-with-sensors
operations:
  - call:
      surface: web
      module: history
      verb: motionSensorInRoom
    body:
      name: $FIRST
      room: $ROOM
    assert:
      - expr: '.data.created == true'
        check: Home Assistant made the first motion sensor
      - expr: '.data.inRoom == true'
        check: the first motion sensor is in the room
  - call:
      surface: web
      module: history
      verb: motionSensorInRoom
    body:
      name: $SECOND
      room: $ROOM
    assert:
      - expr: '.data.created == true'
        check: Home Assistant made the second motion sensor
      - expr: '.data.inRoom == true'
        check: the second motion sensor is in the room
  - call:
      surface: web
      module: more-info
      verb: createToggle
    body:
      name: $LAMP
      room: $ROOM
    assert:
      - expr: '.data.created == true'
        check: Home Assistant made the lamp
      - expr: '.data.inRoom == true'
        check: the lamp is in the room
```
