---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the event \"{event}\" tomorrow in the calendar \"{calendar}\""
---

# Verification: The event is on its day, in its calendar

On a freshly opened Calendar (Month), the event is drawn on the day it was put on, and it belongs to the calendar.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: calendar-event-on-its-day
operations:
  - call:
      surface: web
      module: calendar
      verb: shownOnDay
    body:
      summary: $EVENT
      calendar: $CALENDAR
    assert:
      - expr: '.data.onDay == true'
        check: the event is on the day it was put on
      - expr: '.data.inCalendar == true'
        check: the event is in the calendar it was put in
```
