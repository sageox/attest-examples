---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the MQTT page under Connectivity"
---

# Business Action: Open the MQTT page

Settings > Connectivity, then MQTT.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: mqtt-open-page-from-connectivity
operations:
  - call:
      surface: web
      module: mqtt
      verb: openFromConnectivity
    assert:
      - expr: '.data.arrived == true'
        check: the MQTT page opened
```
