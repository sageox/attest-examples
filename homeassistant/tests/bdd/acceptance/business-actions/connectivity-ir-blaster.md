---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an infrared transmitter and receiver set up"
---

# Business Action: An infrared transmitter and receiver are set up

The home's IR blaster (a mock ESPHome device beside Home Assistant), added through
ESPHome unless this instance has it already.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: connectivity-ir-blaster
operations:
  - call:
      surface: web
      module: connectivity
      verb: irBlaster
    assert:
      - expr: '.data.transmitter == true'
        check: Home Assistant has the infrared transmitter
      - expr: '.data.receiver == true'
        check: Home Assistant has the infrared receiver
```
