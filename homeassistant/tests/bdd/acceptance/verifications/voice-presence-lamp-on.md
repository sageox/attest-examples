---
doc-audience: human
status: validated
aliases:
  verification:
    - "the lamp \"{lamp}\" should be on"
---

# Verification: The lamp is on

The lamp is on. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-lamp-on
operations:
  - call:
      surface: web
      module: voice-presence
      verb: lampIs
    body:
      lamp: $LAMP
      state: on
    assert:
      - expr: '.data.matches == true'
        check: the lamp is not on in Home Assistant
```
