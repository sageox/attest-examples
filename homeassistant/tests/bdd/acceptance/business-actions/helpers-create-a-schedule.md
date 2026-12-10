---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a schedule helper named \"{helper}\" with a block of time on {day} from {from} to {to}"
---

# Business Action: Create a schedule helper with a block

Helpers > Create helper > Schedule, named with this run's tag; on the week grid, drags up the day's part of the week grid from where the block should end to its start time, which draws the block, then Create. Since 2026.10 that is the day's own lane, grabbed on its noon line; on FullCalendar 6 releases (replays) the time rows lie over the days, so the drag starts on the 11:30 row in the middle of the week, Wednesday in this locale.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-create-a-schedule
operations:
  - call:
      surface: web
      module: helpers
      verb: createSchedule
    body:
      helper: $HELPER
      day: $DAY
      from: $FROM
      to: $TO
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the schedule
      - expr: '.data.drawn == "Wednesday 10:00-12:00"'
        check: the block covers the time it was drawn over
```
