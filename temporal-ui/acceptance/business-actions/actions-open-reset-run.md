---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} follows the page's link to the run the reset started"
---

# Business Action: Open the run a reset started

Clicks the link in the page's "This Workflow has been reset" alert, and
waits for that run's page.

**Fails when:** the alert has no link to a run, or the page never opens it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: actions-open-reset-run
operations:
  - call:
      surface: web
      module: actions
      verb: openResetRun
    assert:
      - expr: '.data.opened == true'
        check: the new run's page opened
```
