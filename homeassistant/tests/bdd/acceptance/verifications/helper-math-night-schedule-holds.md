---
doc-audience: human
status: validated
aliases:
  verification:
    - "the schedule \"{schedule}\" should be on at brightness {evening}, with tomorrow's block touching it at midnight"
---

# Verification: night schedule holds

On, at the first block's brightness. (next_event is not asserted: 2026.11.0 names the touching midnight itself.)

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-night-schedule-holds
operations:
  - call:
      surface: web
      module: helper-math
      verb: nightScheduleHolds
    body:
      schedule: $SCHEDULE
      evening: $EVENING
    assert:
      - expr: '.data.matches == true'
        check: "the schedule is off or shows another brightness than the first block's"
```
