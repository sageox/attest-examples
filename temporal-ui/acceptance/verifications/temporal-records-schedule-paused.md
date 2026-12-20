---
doc-audience: human
status: validated
aliases:
  verification:
    - "Temporal records the schedule \"{id}\" as paused, noting \"{note}\""
---

# Verification: Temporal holds the schedule paused, with the note

Asks the Temporal server, through the fixture and not the Web UI, whether
the schedule is paused and what note it keeps.

**Fails when:** the schedule is not paused, or keeps another note.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: temporal-records-schedule-paused
operations:
  - call:
      surface: web
      module: schedules
      verb: scheduleRecord
    body:
      id: $ID
    assert:
      - expr: '.data.paused == "true"'
        check: the schedule to be paused
      - expr: '.data.note == $NOTE'
        check: the schedule to keep the note
```
