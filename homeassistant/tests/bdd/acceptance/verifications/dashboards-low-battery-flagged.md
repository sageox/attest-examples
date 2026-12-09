---
doc-audience: human
status: validated
aliases:
  verification:
    - "the battery at \"{low}\" should be flagged as low, and the one at \"{healthy}\" should not"
---

# Verification: The low battery is flagged, the healthy one is not

The Maintenance dashboard (added in 2026.5) lists every battery with its
level and colors each tile by battery state. The low one is the red tile a
person spots first. Batteries are named "<device> <level>" as the tiles show
them.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-low-battery-flagged
operations:
  - call:
      surface: web
      module: dashboards
      verb: batteries
    body:
      low: $LOW
      healthy: $HEALTHY
    assert:
      - expr: '.data.lowFlagged == true'
        check: the battery that needs replacing is flagged as low
      - expr: '.data.healthyNotFlagged == true'
        check: a healthy battery is not flagged, so the flag means something
```
