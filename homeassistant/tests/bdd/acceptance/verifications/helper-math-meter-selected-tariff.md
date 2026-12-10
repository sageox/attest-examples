---
doc-audience: human
status: validated
aliases:
  verification:
    - "the meter \"{meter}\" should still be on the {tariff} tariff"
---

# Verification: meter selected tariff

The tariff select's state.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-meter-selected-tariff
operations:
  - call:
      surface: web
      module: helper-math
      verb: meterTariffIs
    body:
      meter: $METER
      tariff: $TARIFF
    assert:
      - expr: '.data.matches == true'
        check: "a different tariff is selected than the one chosen"
```
