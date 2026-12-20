---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees the run it started under Recent Runs, {status}"
---

# Verification: Recent Runs shows the run a trigger started

Reads the schedule page's Recent Runs, once its runs have finished: one run,
in the status named, linked to its workflow. Recent Runs is drawn from the
schedule's recorded actions, and has shown the wrong run (ui#3289) and stale
statuses (ui#3799).

**Fails when:** there is no run, more than one, another status, or no link.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: schedules-recent-run
operations:
  - call:
      surface: web
      module: schedules
      verb: recentRuns
    assert:
      - expr: '.data.count == "1"'
        check: Recent Runs to list the one run the trigger started
      - expr: '.data.status == $STATUS'
        check: the run to show this status
      - expr: '.data.linked == true'
        check: the run to link to its workflow
```
