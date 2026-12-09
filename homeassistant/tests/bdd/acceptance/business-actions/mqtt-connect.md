---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} connects Home Assistant to the MQTT broker at \"{broker}\""
---

# Business Action: Connect Home Assistant to the MQTT broker

Settings > Devices & services > Add integration > MQTT > MQTT, the broker's address typed, the rest left as offered, then Submit.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: mqtt-connect
operations:
  - call:
      surface: web
      module: mqtt
      verb: connect
    body:
      broker: $BROKER
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the MQTT connection
```
