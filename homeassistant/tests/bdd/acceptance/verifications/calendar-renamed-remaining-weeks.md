---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the event \"{event}\" in every remaining week instead of \"{old}\""
---

# Verification: Every remaining occurrence carries the new name

Calendar's List (7 days), week by week: the new name in the first week and the weeks after, still nothing in the week whose occurrence was deleted, and the old name nowhere.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: calendar-renamed-remaining-weeks
operations:
  - call:
      surface: web
      module: calendar
      verb: weeksDrawn
    body:
      summary: $EVENT
      old: $OLD
    assert:
      - expr: '.data.firstWeek == true'
        check: the first occurrence carries the new name
      - expr: '.data.nextWeek == false'
        check: the deleted occurrence stays deleted
      - expr: '.data.weeksAfter == true'
        check: the later occurrences carry the new name
      - expr: '.data.oldGone == true'
        check: no occurrence keeps the old name
```
