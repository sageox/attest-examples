---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates an event named \"{event}\" in the calendar \"{calendar}\" for tomorrow at {time}"
---

# Business Action: Add an event for tomorrow at a time

Calendar > tomorrow (from the month) > Add event: what it is (tagged per run), the calendar, the start time (the end follows an hour later), Add event.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: calendar-create-event-on-day
operations:
  - call:
      surface: web
      module: calendar
      verb: createOnDay
    body:
      summary: $EVENT
      calendar: $CALENDAR
      day: tomorrow
      time: $TIME
    assert:
      - expr: '.data.added == true'
        check: the event was added
```
