---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the event \"{event}\" that day"
---

# Verification: The day leaves the other event out

The Day view on screen draws events, none of them this one.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: calendar-day-hides
operations:
  - call:
      surface: web
      module: calendar
      verb: dayHides
    body:
      summary: $EVENT
    assert:
      - expr: '.data.hides == true'
        check: the other day's event is not on this day
```
