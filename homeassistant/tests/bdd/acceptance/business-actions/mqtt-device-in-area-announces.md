---
doc-audience: human
status: validated
aliases:
  primary:
    - "a device named \"{device}\" in the area \"{area}\" announces a sensor \"{sensor_name}\" over MQTT"
---

# Business Action: A device in an area announces itself over MQTT

An MQTT device announcing one sensor and suggesting its area (MQTT discovery's suggested_area), sent from the MQTT page's publish card. Home Assistant puts the device in that area, creating it if needed, before naming the entity. An earlier announcement is withdrawn first, so the entity ID is made afresh.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: mqtt-device-in-area-announces
operations:
  - call:
      surface: web
      module: mqtt
      verb: announceInArea
    body:
      device: $DEVICE
      area: $AREA
      sensorName: $SENSOR_NAME
    assert:
      - expr: '.data.appeared == true'
        check: Home Assistant created the announced entity
```
