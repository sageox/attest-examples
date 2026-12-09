---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets the thermostat card \"{thermostat}\" to {degrees} degrees"
---

# Business Action: Set the thermostat from its card

Presses the card's plus or minus until it shows the target asked for.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-set-thermostat
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: setThermostat
    body:
      thermostat: $THERMOSTAT
      degrees: $DEGREES
    assert:
      - expr: '.data.reached == true'
        check: the thermostat card shows the target asked for
```
