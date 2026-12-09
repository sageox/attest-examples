---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a calendar named \"{calendar}\" with the event \"{event}\" {day}"
---

# Business Action: A calendar of this run's own with one event

Sets up a Local calendar (tagged per run), then adds the event (tagged per run) at 10:00 on the day named ("tomorrow", "the day after tomorrow"), from Calendar > that day > Add event.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: calendar-have-a-calendar-with-event
operations:
  - call:
      surface: web
      module: integrations
      verb: hasCalendar
    body:
      name: $CALENDAR
    assert:
      - expr: '.data.added == true'
        check: Home Assistant set up the calendar
  - call:
      surface: web
      module: calendar
      verb: createOnDay
    body:
      summary: $EVENT
      calendar: $CALENDAR
      day: $DAY
      time: "10:00"
    assert:
      - expr: '.data.added == true'
        check: the event was added
```
