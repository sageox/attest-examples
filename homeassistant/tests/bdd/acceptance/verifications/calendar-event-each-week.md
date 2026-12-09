---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the event \"{event}\" in each of the coming weeks of the calendar \"{calendar}\""
---

# Verification: The weekly event is in every coming week

Calendar's List (7 days), from today and then week by week for four weeks: the event is drawn once in each.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: calendar-event-each-week
operations:
  - call:
      surface: web
      module: calendar
      verb: inEachWeek
    body:
      summary: $EVENT
    assert:
      - expr: '.data.everyWeek == true'
        check: the event repeats every week
```
