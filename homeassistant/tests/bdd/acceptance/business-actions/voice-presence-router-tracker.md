---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has a router tracker named \"{name}\" over MQTT"
---

# Business Action: A router tracker over MQTT

A router tracker over MQTT. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-router-tracker
operations:
  - call:
      surface: web
      module: voice-presence
      verb: announceRouter
    body:
      name: $NAME
    assert:
      - expr: '.data.announced == true'
        check: the router tracker was announced and Home Assistant shows it
```
