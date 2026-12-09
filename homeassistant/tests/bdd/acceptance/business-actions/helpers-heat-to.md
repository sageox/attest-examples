---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets the thermostat \"{helper}\" to heat to {temperature} degrees"
---

# Business Action: Set a thermostat to heat to a temperature

Sets the thermostat to Heat at that target through Settings > Tools > Actions. Its own dialog steps by 0.1 degree up from 7, and its round dial cannot yet be aimed at an exact value by the harness.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-heat-to
operations:
  - call:
      surface: web
      module: helpers
      verb: heatTo
    body:
      helper: $HELPER
      temperature: $TEMPERATURE
    assert:
      - expr: '.data.heating == true'
        check: the thermostat is heating to that temperature
```
