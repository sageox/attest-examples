---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a weekly event named \"{event}\" in the calendar \"{calendar}\""
---

# Business Action: Add a weekly event

Calendar > tomorrow (from the month) > Add event: what it is (tagged per run), the calendar, Repeat: Weekly, Add event. Starting tomorrow keeps it off today.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: calendar-create-weekly
operations:
  - call:
      surface: web
      module: calendar
      verb: createWeekly
    body:
      summary: $EVENT
      calendar: $CALENDAR
    assert:
      - expr: '.data.added == true'
        check: the weekly event was added
```
