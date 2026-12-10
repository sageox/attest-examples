---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should see no energy from \"{meter}\" for yesterday on the Energy dashboard"
---

# Verification: No energy for yesterday

The Energy dashboard for yesterday: nothing from the meter. Its history
stayed behind on the old home.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-energy-yesterday-empty
operations:
  - call:
      surface: web
      module: config-access
      verb: energyYesterday
    body:
      meter: $METER
    assert:
      - expr: '.data.empty == true'
        check: "yesterday shows no energy from the meter"
```
