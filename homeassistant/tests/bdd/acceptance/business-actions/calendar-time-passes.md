---
doc-audience: human
status: validated
aliases:
  primary:
    - "the time passes the moment where \"{first}\" ends and \"{second}\" begins"
---

# Business Action: The clock passes the moment the events meet

Watches the calendar's state in Home Assistant from before that moment until over a minute after the calendar moved on to the second event, noting whether it was ever off. Nothing is changed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: calendar-time-passes
operations:
  - call:
      surface: web
      module: calendar
      verb: watchBoundary
    body:
      second: $SECOND
    assert:
      - expr: '.data.passed == true'
        check: the moment passed and the calendar moved on to the second event
```
