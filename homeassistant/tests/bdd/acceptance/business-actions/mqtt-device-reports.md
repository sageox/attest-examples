---
doc-audience: human
status: validated
aliases:
  primary:
    - "the switch \"{switch_name}\" reports \"{switch_state}\" and the sensor \"{sensor_name}\" reports \"{sensor_value}\" over MQTT"
---

# Business Action: The device reports its states over MQTT

The announced device publishes its switch's and its sensor's states on their state topics (from the MQTT page's publish card).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: mqtt-device-reports
operations:
  - call:
      surface: web
      module: mqtt
      verb: reportStates
    body:
      switchName: $SWITCH_NAME
      switchState: $SWITCH_STATE
      sensorName: $SENSOR_NAME
      sensorValue: $SENSOR_VALUE
    assert:
      - expr: '.data.published == true'
        check: the states were published
```
