---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should see the 12 kWh of yesterday from \"{meter}\" on the Energy dashboard"
---

# Verification: Yesterday's energy

The Energy dashboard for yesterday: the meter's whole seeded day, 12 kWh.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-energy-yesterday-whole
operations:
  - call:
      surface: web
      module: config-access
      verb: energyYesterday
    body:
      meter: $METER
    assert:
      - expr: '.data.whole == true'
        check: "yesterday's 12 kWh came along with the history"
```
