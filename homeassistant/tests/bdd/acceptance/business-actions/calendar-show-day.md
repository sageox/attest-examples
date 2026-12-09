---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the Calendar to the day view for tomorrow"
---

# Business Action: Show tomorrow on its own

Presses Calendar's Day view, then Next until tomorrow is shown.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: calendar-show-day
operations:
  - call:
      surface: web
      module: calendar
      verb: showDay
    body:
      day: tomorrow
    assert:
      - expr: '.data.shown == true'
        check: tomorrow is shown
```
