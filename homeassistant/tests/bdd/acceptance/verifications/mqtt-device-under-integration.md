---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the MQTT device \"{device}\" under the MQTT integration"
---

# Verification: The device is under MQTT

Settings > Devices & services > MQTT lists the device under the broker connection.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: mqtt-device-under-integration
operations:
  - call:
      surface: web
      module: mqtt
      verb: deviceUnderIntegration
    body:
      device: $DEVICE
    assert:
      - expr: '.data.listed == true'
        check: the device is listed under the MQTT connection
```
