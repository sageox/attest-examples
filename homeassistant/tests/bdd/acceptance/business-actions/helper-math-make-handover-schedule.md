---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} makes the schedule \"{schedule}\" with a brightness {first} block that ends the moment its brightness {second} block starts, {seconds} seconds from now"
---

# Business Action: make handover schedule

Two touching blocks on today, the seam a few seconds ahead: midnight's touching seam, but one that can be watched.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-make-handover-schedule
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeHandoverSchedule
    body:
      schedule: $SCHEDULE
      first: $FIRST
      second: $SECOND
      seconds: $SECONDS
    assert:
      - expr: '.data.created == true'
        check: "Home Assistant did not create the schedule"
```
