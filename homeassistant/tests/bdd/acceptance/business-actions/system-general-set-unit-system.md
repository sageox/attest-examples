---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the unit system to \"{unit_system}\""
---

# Business Action: Change the unit system

"Metric" or "US customary" in the regional settings, then Save. "Update the unit of all sensors" is turned off so only temperatures follow the change (Home Assistant converts those either way), leaving the other sensors as they were.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: system-general-set-unit-system
operations:
  - call:
      surface: web
      module: system-general
      verb: setUnitSystem
    body:
      system: $UNIT_SYSTEM
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the new unit system
```
