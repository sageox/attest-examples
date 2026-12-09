---
doc-audience: human
status: validated
aliases:
  fast:
    - "Home Assistant is connected to the MQTT broker at \"{broker}\""
---

# Business Action: Connected to the MQTT broker

The MQTT page shows the broker online; if MQTT is not set up yet, it is added first through Settings > Devices & services, as in "connects Home Assistant to the MQTT broker". Scenarios running side by side may race to add it; Home Assistant keeps one connection either way.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: mqtt-connected
operations:
  - call:
      surface: web
      module: mqtt
      verb: ensureConnected
    body:
      broker: $BROKER
    assert:
      - expr: '.data.configured == true'
        check: Home Assistant has an MQTT connection
      - expr: '.data.online == true'
        check: the MQTT broker is online
```
