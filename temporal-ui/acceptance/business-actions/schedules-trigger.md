---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} runs it now"
---

# Business Action: Trigger the open schedule now

Schedule Actions, Trigger, and confirm with the overlap policy the dialog
starts on, the schedule's own. The Web UI shows no toast for this; the page
reloads the schedule a second later.

**Fails when:** the dialog does not open, or the Web UI's API refuses the
trigger.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: schedules-trigger
operations:
  - call:
      surface: web
      module: schedules
      verb: trigger
    assert:
      - expr: '.status == "completed"'
        check: the Trigger Immediately dialog opened and took the confirmation
      - expr: '.data.answered == "200"'
        check: the Web UI's API to accept the trigger
```
