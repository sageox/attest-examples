---
doc-audience: human
status: validated
aliases:
  primary:
    - "a device named \"{device}\" announces a switch \"{switch_name}\" and a sensor \"{sensor_name}\" over MQTT"
---

# Business Action: A device announces itself over MQTT

What an MQTT device sends to be discovered: one retained config message per entity on Home Assistant's discovery topics, both under one device. Sent from the MQTT page's publish card, since the session cannot reach the broker itself. Earlier announcements of the same device are withdrawn first, so what the lists show is this one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: mqtt-device-announces
operations:
  - call:
      surface: web
      module: mqtt
      verb: announce
    body:
      device: $DEVICE
      switchName: $SWITCH_NAME
      sensorName: $SENSOR_NAME
    assert:
      - expr: '.data.appeared == true'
        check: Home Assistant created both entities the device announced
```
