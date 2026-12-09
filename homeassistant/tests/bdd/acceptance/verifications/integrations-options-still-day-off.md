---
doc-audience: human
status: validated
aliases:
  verification:
    - "the options of the integration \"{integration}\" should still treat \"{day}\" as a day off after the reload"
---

# Verification: The saved options after a reload

Opens the options form again (without saving): the day is not among the workdays, Monday still is.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-options-still-day-off
operations:
  - call:
      surface: web
      module: integrations
      verb: optionsShowDayOff
    body:
      integration: $INTEGRATION
      day: $DAY
    assert:
      - expr: '.data.dayOff == true'
        check: the saved options leave the day out
      - expr: '.data.othersKept == true'
        check: the other workdays are still there
```
