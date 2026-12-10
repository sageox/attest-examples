---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds an all-day event \"{event}\" for today to it"
---

# Business Action: Add an all-day event for today

Adds an event to the calendar just created, as an all-day event on the date
the editor proposes (today), so the run's time of day cannot move it. The
driver appends a short random tag to the event name.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-add-an-all-day-event
operations:
  - call:
      surface: web
      module: dashboards
      verb: addAllDayEvent
    body:
      summary: $EVENT
    assert:
      - expr: '.data.added == true'
        check: the event shows on the calendar
```
