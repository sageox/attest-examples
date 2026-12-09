---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has a GPS tracker named \"{name}\" over MQTT"
---

# Business Action: A GPS tracker over MQTT

A GPS tracker over MQTT. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-gps-tracker
operations:
  - call:
      surface: web
      module: voice-presence
      verb: announceGps
    body:
      name: $NAME
    assert:
      - expr: '.data.announced == true'
        check: the GPS tracker was announced and Home Assistant shows it
```
