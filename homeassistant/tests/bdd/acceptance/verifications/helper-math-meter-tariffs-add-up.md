---
doc-audience: human
status: validated
aliases:
  verification:
    - "the tariffs of the meter \"{meter}\" should add up to {total}"
---

# Verification: meter tariffs add up

Sum over the tariff readings.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-meter-tariffs-add-up
operations:
  - call:
      surface: web
      module: helper-math
      verb: meterTotals
    body:
      meter: $METER
      total: $TOTAL
    assert:
      - expr: '.data.matches == true'
        check: "the tariffs do not add up to what the source rose by"
```
