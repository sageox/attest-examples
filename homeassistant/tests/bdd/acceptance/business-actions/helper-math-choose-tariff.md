---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} selects the {tariff} tariff of the meter \"{meter}\""
---

# Business Action: choose tariff

The meter's tariff select entity.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-choose-tariff
operations:
  - call:
      surface: web
      module: helper-math
      verb: chooseTariff
    body:
      meter: $METER
      tariff: $TARIFF
    assert:
      - expr: '.data.selected == true'
        check: "the tariff did not change"
```
