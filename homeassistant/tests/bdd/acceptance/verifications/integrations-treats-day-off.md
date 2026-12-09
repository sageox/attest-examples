---
doc-audience: human
status: validated
aliases:
  verification:
    - "the integration \"{integration}\" should treat \"{day}\" as a day off"
---

# Verification: The day is a day off

Reads the Workday sensor in Home Assistant: the day is no longer among its workdays.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-treats-day-off
operations:
  - call:
      surface: web
      module: integrations
      verb: treatsDayOff
    body:
      integration: $INTEGRATION
      day: $DAY
    assert:
      - expr: '.data.dayOff == true'
        check: Home Assistant no longer counts the day as a workday
```
