---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees the schedule paused, with the note \"{note}\""
---

# Verification: The schedule page shows it paused, and why

Reads the schedule page: the status badge, and the note under Advanced
Settings. A Paused badge has looked like Running before (ui#3916).

**Fails when:** the badge reads anything but Paused, or the note differs.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: schedules-paused
operations:
  - call:
      surface: web
      module: schedules
      verb: scheduleState
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.status == "paused"'
        check: the badge to read Paused
      - expr: '.data.note == $NOTE'
        check: the page to show the note
```
