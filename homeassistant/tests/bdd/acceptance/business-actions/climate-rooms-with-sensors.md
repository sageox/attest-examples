---
doc-audience: human
status: validated
aliases:
  fast:
    - "the rooms \"{first}\" and \"{second}\" each have a temperature sensor and a humidity sensor"
---

# Business Action: Two rooms, each with its own temperature and humidity sensor

The demo has one temperature and one humidity sensor and no room holding them, so each room is this run's own (tagged per run): Settings > Areas > Create area, then a Template sensor helper for each reading (21.5 °C, 45 %), each put in the room, and chosen as the room's Temperature sensor and Humidity sensor in its settings.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: climate-rooms-with-sensors
operations:
  - call:
      surface: web
      module: climate
      verb: roomWithSensors
    body:
      room: $FIRST
    assert:
      - expr: '.data.sensorsChosen == true'
        check: the first room's sensors are set
  - call:
      surface: web
      module: climate
      verb: roomWithSensors
    body:
      room: $SECOND
    assert:
      - expr: '.data.sensorsChosen == true'
        check: the second room's sensors are set
```
