---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a calendar named \"{calendar}\" with a weekly event \"{event}\""
---

# Business Action: A calendar of this run's own with a weekly event

Sets up a Local calendar (tagged per run), then adds a weekly event (tagged per run) starting tomorrow, from Calendar > that day > Add event > Repeat: Weekly.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: calendar-have-a-calendar-with-weekly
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
      verb: createWeekly
    body:
      summary: $EVENT
      calendar: $CALENDAR
    assert:
      - expr: '.data.added == true'
        check: the weekly event was added
```
