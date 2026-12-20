---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} follows the confirmation to the new run"
---

# Business Action: Follow the start confirmation to the new run

The Start Workflow form stays put after a start and shows "Workflow started
successfully" for a few seconds, as a link to the new run. Clicks it.

**Fails when:** no confirmation is shown, or its link opens no run.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: actions-open-started-run
operations:
  - call:
      surface: web
      module: actions
      verb: openStarted
    assert:
      - expr: '.data.opened == true'
        check: the confirmation's link to open the new run
```
