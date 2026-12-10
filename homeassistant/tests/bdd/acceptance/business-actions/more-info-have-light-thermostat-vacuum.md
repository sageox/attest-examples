---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a light named \"{light}\", a thermostat named \"{thermostat}\" and a robot vacuum named \"{vacuum}\" that is docked"
---

# Business Action: A light, a thermostat and a docked robot vacuum

Checks the home has each device by that name, and sends the vacuum home (and waits for it to dock) if a previous run left it out cleaning.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: more-info-have-light-thermostat-vacuum
operations:
  - call:
      surface: web
      module: more-info
      verb: knowsDevice
    body:
      device: $LIGHT
    assert:
      - expr: '.data.found == true'
        check: the home has the light
  - call:
      surface: web
      module: more-info
      verb: knowsDevice
    body:
      device: $THERMOSTAT
    assert:
      - expr: '.data.found == true'
        check: the home has the thermostat
  - call:
      surface: web
      module: more-info
      verb: ensureVacuumDocked
    body:
      device: $VACUUM
    assert:
      - expr: '.data.docked == true'
        check: the robot vacuum is on its dock
```
