---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the MQTT broker is connected"
    - "{persona} should see that the MQTT broker is online"
---

# Verification: The MQTT broker is online

The status at the top of the MQTT page reads "Online".

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: mqtt-broker-online
operations:
  - call:
      surface: web
      module: mqtt
      verb: brokerStatus
    assert:
      - expr: '.data.online == true'
        check: the MQTT page shows the broker online
```
