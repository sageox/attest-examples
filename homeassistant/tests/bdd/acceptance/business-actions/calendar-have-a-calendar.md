---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a calendar named \"{calendar}\""
---

# Business Action: A calendar of this run's own

Sets up a Local calendar (Settings > Integrations > Add integration > Local calendar) named with a per-run tag. The scenario removes it at the end.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: calendar-have-a-calendar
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
```
