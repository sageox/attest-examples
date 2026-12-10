---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the individual devices chart show \"{first}\" at {first_kwh} kWh and \"{second}\" at {second_kwh} kWh, {total} kWh together"
---

# Verification: energy-accounting-bars-not-doubled

The chart draws the upstream device with only what its child does not explain, so the two bars add up to the upstream device's own meter.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-bars-not-doubled
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: deviceBars
    body:
      first: $FIRST
      firstKwh: $FIRST_KWH
      second: $SECOND
      secondKwh: $SECOND_KWH
      total: $TOTAL
    assert:
      - expr: '.data.matches == true'
        check: the devices chart counted the usage twice or showed other numbers
```
