---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona}'s store runs its nightly report on a schedule"
---

# Business Action: A nightly report on a schedule

A fresh namespace holding a quiet day (one order shipped, one waiting for
approval) and the schedule "nightly-report", which starts the nightly report
once a day at an hour twelve hours from now. It never fires during a
scenario, so every run it shows is one a person started. Opens the
workflows list.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-schedule
operations:
  - call:
      surface: web
      module: fixture
      verb: prepare
    body:
      dataset: "a nightly report schedule"
    assert:
      - expr: '.status == "completed"'
        check: the fixture created a namespace, its orders and the listed schedule
      - expr: '.data.total == "2"'
        check: Temporal lists both orders and no scheduled run yet
  - call:
      surface: web
      module: fixture
      verb: openWorkflows
    assert:
      - expr: '.data.opened == true'
        check: the workflows list opened and showed its rows
```
