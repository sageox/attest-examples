---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the event \"{first}\" from \"{first_calendar}\" and the event \"{second}\" from \"{second_calendar}\" together"
---

# Verification: Two calendars' events on one screen

The calendar on screen draws both events at once, each belonging to its own calendar.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: calendar-events-together
operations:
  - call:
      surface: web
      module: calendar
      verb: drawnTogether
    body:
      first: $FIRST
      firstCalendar: $FIRST_CALENDAR
      second: $SECOND
      secondCalendar: $SECOND_CALENDAR
    assert:
      - expr: '.data.together == true'
        check: both events are on the same screen
      - expr: '.data.ownCalendars == true'
        check: each event comes from its own calendar
```
