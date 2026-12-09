---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a device named \"{device_name}\" that no longer exists in the home"
---

# Business Action: A device that left the home

An MQTT device announces itself with a temperature sensor (its announcement not kept by the broker), then reports itself offline for good. The name carries a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: devices-have-a-gone-device
operations:
  - call:
      surface: web
      module: devices
      verb: haveGoneDevice
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.announced == true'
        check: Home Assistant added the device
      - expr: '.data.offline == true'
        check: "the device shows as gone: its sensor is unavailable"
```
