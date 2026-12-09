---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the options of the integration \"{integration}\" to treat \"{day}\" as a day off"
---

# Business Action: Change the Workday options

The entry's Configure button, then the day's remove button in the workdays, then Submit.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: integrations-day-off-in-options
operations:
  - call:
      surface: web
      module: integrations
      verb: workdayDayOff
    body:
      integration: $INTEGRATION
      day: $DAY
    assert:
      - expr: '.data.saved == true'
        check: the options were saved
```
