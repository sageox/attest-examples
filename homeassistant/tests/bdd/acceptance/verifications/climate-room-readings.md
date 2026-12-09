---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the temperature and humidity of the room \"{room}\""
---

# Verification: The room's temperature and humidity

Climate draws the room's heading, and its Temperature and Humidity tiles read the room's sensors.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: climate-room-readings
operations:
  - call:
      surface: web
      module: climate
      verb: roomReadings
    body:
      room: $ROOM
    assert:
      - expr: '.data.heading == true'
        check: Climate shows the room
      - expr: '.data.both == true'
        check: the room's temperature and humidity are shown
```
