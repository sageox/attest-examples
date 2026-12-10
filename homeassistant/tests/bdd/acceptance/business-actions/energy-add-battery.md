---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the battery \"{battery}\""
---

# Business Action: Add a battery system

Settings > Dashboards > Energy > Add battery system: the battery's meters for energy charged and discharged, and its display name.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-add-battery
operations:
  - call:
      surface: web
      module: energy
      verb: addBattery
    body:
      battery: $BATTERY
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the battery
```
