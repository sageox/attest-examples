---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the battery at {percent} percent at the top of the details"
---

# Verification: The battery at the top of the details

Reads the battery beside the state in the details' header: its level and its
battery icon.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: more-info-battery-in-details
operations:
  - call:
      surface: web
      module: more-info
      verb: batteryInDetails
    body:
      percent: $PERCENT
    assert:
      - expr: '.data.icon == true'
        check: the details show a battery icon
      - expr: '.data.matches == true'
        check: the details show the battery level the vacuum reports
```
