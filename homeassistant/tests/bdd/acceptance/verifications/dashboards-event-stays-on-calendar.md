---
doc-audience: human
status: validated
aliases:
  verification:
    - "the event should still be on the calendar when {persona} reloads it, filed under the household calendar"
---

# Verification: The event stays on the calendar

Reloads the Calendar page and lists the next 7 days (the month view hides a
busy day's extra events behind "+N more"). The event is there as an all-day
event, and opening it shows it belongs to the household calendar.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-event-stays-on-calendar
operations:
  - call:
      surface: web
      module: dashboards
      verb: eventAfterReload
    assert:
      - expr: '.data.shown == true'
        check: the event is still on the calendar after a reload
      - expr: '.data.allDay == true'
        check: the event is listed as all-day, as the owner entered it
      - expr: '.data.inCalendar == true'
        check: the event belongs to the household calendar
```
