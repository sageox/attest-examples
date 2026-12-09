---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} keeps a calendar named \"{calendar_name}\" in Home Assistant"
---

# Business Action: Keep a calendar in Home Assistant

Makes sure the household's own calendar exists, creating it from the Calendar
page (Create calendar, which sets up a Local Calendar) the first time. Later
runs reuse it, so the event editor never has to ask which calendar to use.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboards-keep-a-calendar
operations:
  - call:
      surface: web
      module: dashboards
      verb: ensureCalendar
    body:
      name: $CALENDAR_NAME
    assert:
      - expr: '.data.listed == true'
        check: the household calendar is listed under My calendars
```
