---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} makes the schedule \"{schedule}\" as two touching blocks on consecutive days: from now to midnight at brightness {evening}, and midnight to 05:00 at brightness {morning}"
---

# Business Action: make night schedule

A block cannot cross midnight, so the night is two blocks that touch: today until 24:00 and tomorrow from 00:00, each with its own brightness. Starts a minute ago, so the schedule is mid-block at any time of day.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-make-night-schedule
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeNightSchedule
    body:
      schedule: $SCHEDULE
      evening: $EVENING
      morning: $MORNING
    assert:
      - expr: '.data.created == true'
        check: "Home Assistant did not create the schedule"
```
