---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the first run of \"{id}\""
---

# Business Action: Open a workflow's first run

The list shows one row per run, newest first. Clicks the workflow's ID in
the bottom row of its runs, landing on its earliest run. That run's
navigation offers a next run and no previous one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: details-open-first-run
operations:
  - call:
      surface: web
      module: details
      verb: openFirstRun
    body:
      id: $ID
    assert:
      - expr: '.data.opened == true'
        check: the run's page opened
      - expr: '.data.id == $ID'
        check: the page is this workflow's
      - expr: '.data.first == true'
        check: the run's navigation to offer no earlier run
```
