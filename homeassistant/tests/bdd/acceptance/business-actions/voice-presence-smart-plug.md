---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has a smart plug named \"{name}\" over MQTT"
---

# Business Action: A smart plug over MQTT

A smart plug over MQTT. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-smart-plug
operations:
  - call:
      surface: web
      module: voice-presence
      verb: announceSwitch
    body:
      name: $NAME
    assert:
      - expr: '.data.announced == true'
        check: the plug was announced and Home Assistant shows it
```
