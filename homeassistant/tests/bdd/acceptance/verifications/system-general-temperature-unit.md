---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see temperatures such as the \"{entity}\" in \"{unit}\""
---

# Verification: Temperatures in the chosen unit

How Home Assistant reports the named temperature sensor's unit (its REST state, read-only), which every page shows it in.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-general-temperature-unit
operations:
  - call:
      surface: web
      module: system-general
      verb: unitOf
    body:
      entity: $ENTITY
      unit: $UNIT
    assert:
      - expr: '.data.found == true'
        check: exactly one entity has that name
      - expr: '.data.matches == true'
        check: the temperature is reported in the chosen unit
```
