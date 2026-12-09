---
doc-audience: human
status: validated
aliases:
  verification:
    - "the lamp \"{lamp}\" should be off"
---

# Verification: The lamp is off

The lamp is off. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-lamp-off
operations:
  - call:
      surface: web
      module: voice-presence
      verb: lampIs
    body:
      lamp: $LAMP
      state: off
    assert:
      - expr: '.data.matches == true'
        check: the lamp is not off in Home Assistant
```
