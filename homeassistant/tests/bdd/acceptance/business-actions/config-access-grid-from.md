---
doc-audience: human
status: draft
aliases:
  primary:
    - "the home's grid consumption is measured by \"{meter}\""
---

# Business Action: The home's grid meter

Energy settings emptied, then the grid consumption from the meter (the
fixture seeds its past: 12 kWh every whole day).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-grid-from
operations:
  - call:
      surface: web
      module: config-access
      verb: gridFrom
    body:
      meter: $METER
    assert:
      - expr: '.data.cleared == true'
        check: "the energy settings started empty"
      - expr: '.data.saved == true'
        check: "Home Assistant saved the grid meter"
```
