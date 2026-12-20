---
doc-audience: human
status: validated
aliases:
  verification:
    - "Temporal records one run started by the schedule \"{id}\", {status}"
---

# Verification: Temporal holds the run the schedule started

Asks the Temporal server, through the fixture and not the Web UI, for the
schedule's recorded actions and the status of each run they started.

**Fails when:** the schedule started no run or more than one, or the run is
in another status.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: temporal-records-schedule-run
operations:
  - call:
      surface: web
      module: schedules
      verb: scheduleRecord
    body:
      id: $ID
    assert:
      - expr: '.data.runs == "1"'
        check: the schedule to have started exactly one run
      - expr: '.data.status == $STATUS'
        check: the run to be in this status
```
