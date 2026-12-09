---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the water use of the Energy dashboard for yesterday"
---

# Business Action: Water use, yesterday

The Energy dashboard's Water view, switched to Yesterday: a whole seeded day, so the split is exact whatever the time of day.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-open-water
operations:
  - call:
      surface: web
      module: energy
      verb: openWater
    body:
      period: yesterday
    assert:
      - expr: '.data.opened == true'
        check: the water use opened on yesterday
```
