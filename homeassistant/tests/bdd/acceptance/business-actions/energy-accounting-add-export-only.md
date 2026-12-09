---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a second grid connection that only exports \"{meter}\", with the power sensor \"{power}\" measured inverted"
---

# Business Action: energy-accounting-add-export-only

Add grid connection: no import meter, the export meter, power type Inverted with the power sensor, no cost tracking, Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accounting-add-export-only
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: addExportOnlyGrid
    body:
      meter: $METER
      power: $POWER
    assert:
      - expr: '.data.saved == true'
        check: the export-only connection was saved
```
