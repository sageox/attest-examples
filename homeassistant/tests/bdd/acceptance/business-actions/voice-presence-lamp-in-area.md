---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan puts the lamp \"{lamp}\" in the area \"{area}\""
---

# Business Action: Put a lamp in an area

Put a lamp in an area. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-lamp-in-area
operations:
  - call:
      surface: web
      module: voice-presence
      verb: putLampInArea
    body:
      lamp: $LAMP
      area: $AREA
    assert:
      - expr: '.data.moved == true'
        check: the lamp is in the area
```
