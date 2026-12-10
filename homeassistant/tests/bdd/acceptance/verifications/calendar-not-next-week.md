---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the event \"{event}\" next week"
---

# Verification: The occurrence is gone from next week

Calendar's List (7 days), week by week: the week after the first draws no occurrence.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: calendar-not-next-week
operations:
  - call:
      surface: web
      module: calendar
      verb: weeksDrawn
    body:
      summary: $EVENT
    assert:
      - expr: '.data.nextWeek == false'
        check: the deleted occurrence is gone
```
