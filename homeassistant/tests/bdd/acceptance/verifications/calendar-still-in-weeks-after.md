---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still see the event \"{event}\" in the weeks after"
---

# Verification: The series carries on

Calendar's List (7 days), week by week: the first week and the weeks after the deleted one still draw the event.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: calendar-still-in-weeks-after
operations:
  - call:
      surface: web
      module: calendar
      verb: weeksDrawn
    body:
      summary: $EVENT
    assert:
      - expr: '.data.firstWeek == true'
        check: the first occurrence is still there
      - expr: '.data.weeksAfter == true'
        check: the weeks after still have the event
```
