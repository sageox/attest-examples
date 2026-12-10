---
doc-audience: human
status: validated
aliases:
  fast:
    - "the battery \"{battery}\" has meters of its own for the energy charged and discharged"
---

# Business Action: A battery's two meters

Starts from empty energy settings, then makes two Template sensor helpers (energy, kWh, total increasing; tagged per run) for the energy charged into and discharged from the battery. The fixture's two energy meters go to the grid and the solar panels, and Home Assistant lets a meter serve one source only. They have no past, so the battery shows no energy yet.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: energy-battery-meters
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
      verb: batteryMeters
    body:
      battery: $BATTERY
    assert:
      - expr: '.data.made == true'
        check: Home Assistant made both meters
```
