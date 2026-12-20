---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} follows it to its latest run"
---

# Business Action: Follow a workflow to its latest run

From an earlier run's page, clicks the "Latest Execution" link in the
header's details. Temporal's own latest run, read through the fixture,
backs where the link led.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: details-follow-latest-run
operations:
  - call:
      surface: web
      module: details
      verb: followLatest
    assert:
      - expr: '.data.followed == true'
        check: the link led to another run's page
      - expr: '.data.latest == true'
        check: the link led to the run Temporal holds as latest
```
