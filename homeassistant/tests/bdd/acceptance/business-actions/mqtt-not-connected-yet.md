---
doc-audience: human
status: validated
aliases:
  fast:
    - "Home Assistant is not connected to an MQTT broker yet"
---

# Business Action: No MQTT connection yet

Settings > Devices & services > MQTT: deletes the broker connection an earlier scenario made, with its devices, so connecting starts from nothing. Home Assistant allows one MQTT connection, so this changes MQTT for every scenario: the scenario that uses it runs alone.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: mqtt-not-connected-yet
operations:
  - call:
      surface: web
      module: mqtt
      verb: brokerAbsent
    assert:
      - expr: '.data.absent == true'
        check: Home Assistant has no MQTT connection
```
