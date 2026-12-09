---
doc-audience: human
status: validated
aliases:
  fast:
    - "the home's energy sources are grid consumption from \"{grid}\" and solar production from \"{solar}\""
    - "the home's energy sources are grid consumption from \"{grid}\" and solar production from \"{solar}\", with no battery"
---

# Business Action: Grid and solar as the home's energy sources

Settings > Dashboards > Energy: Add grid connection (the meter of energy imported from the grid), then Add solar production. Nothing else, so there is no battery. The settings are one per home and start empty; the scenario clears them at the end.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: energy-grid-and-solar
operations:
  - call:
      surface: web
      module: energy
      verb: clearAll
    assert:
      - expr: '.data.cleared == true'
        check: the energy settings start empty
  - call:
      surface: web
      module: energy
      verb: addGrid
    body:
      meter: $GRID
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the grid connection
  - call:
      surface: web
      module: energy
      verb: addSource
    body:
      kind: solar
      meter: $SOLAR
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the solar production
```
