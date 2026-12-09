---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the grid connection \"{name}\" for the energy imported by \"{meter}\""
---

# Business Action: energy-accounting-add-grid

Settings > Dashboards > Energy > Add grid connection: the import meter and its display name, nothing else, Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accounting-add-grid
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: addGridNamed
    body:
      name: $NAME
      meter: $METER
    assert:
      - expr: '.data.saved == true'
        check: the grid connection was saved
```
