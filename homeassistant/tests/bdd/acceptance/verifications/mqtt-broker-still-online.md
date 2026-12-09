---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the MQTT broker is still connected"
---

# Verification: The MQTT broker is still online

Opens the MQTT page afresh: its status still reads "Online".

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: mqtt-broker-still-online
operations:
  - call:
      surface: web
      module: mqtt
      verb: brokerStatus
    body:
      fresh: true
    assert:
      - expr: '.data.online == true'
        check: the MQTT page still shows the broker online
```
