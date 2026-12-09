---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that \"{first}\" (\"{first_meter}\") used more energy than \"{second}\" (\"{second_meter}\") yesterday, each with its own total"
---

# Verification: Which device used the most

The individual devices chart lists the first device before the second with the bigger total, and each total is its meter's whole seeded day.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-devices-ranked
operations:
  - call:
      surface: web
      module: energy
      verb: devicesRanked
    body:
      first: $FIRST
      second: $SECOND
      firstMeter: $FIRST_METER
      secondMeter: $SECOND_METER
    assert:
      - expr: '.data.firstMost == true'
        check: the device that used the most comes first
      - expr: '.data.totals == true'
        check: each device shows its own total for the day
```
