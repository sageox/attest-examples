---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the event \"{event}\" anywhere in the calendar \"{calendar}\""
---

# Verification: The series is gone

Calendar's List (7 days), week by week for four weeks: the event is drawn nowhere.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: calendar-nowhere
operations:
  - call:
      surface: web
      module: calendar
      verb: weeksDrawn
    body:
      summary: $EVENT
    assert:
      - expr: '.data.nowhere == true'
        check: no occurrence is left
```
