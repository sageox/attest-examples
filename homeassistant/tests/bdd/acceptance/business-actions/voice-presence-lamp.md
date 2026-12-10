---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has a lamp named \"{name}\" over MQTT"
---

# Business Action: A lamp over MQTT

A lamp over MQTT. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-lamp
operations:
  - call:
      surface: web
      module: voice-presence
      verb: announceLamp
    body:
      name: $NAME
    assert:
      - expr: '.data.announced == true'
        check: the lamp was announced and Home Assistant shows it
```
