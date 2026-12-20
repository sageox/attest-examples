---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees the reason \"{reason}\" in its history"
---

# Verification: The Event History records why the workflow was terminated

Opens the Event History tab, expands the Workflow Execution Terminated event
and reads its Reason.

**Fails when:** there is no such event, or its reason is not the one given.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: actions-termination-reason
operations:
  - call:
      surface: web
      module: actions
      verb: terminationReason
    assert:
      - expr: '.data.event == "Workflow Execution Terminated"'
        check: the history to hold the termination
      - expr: '.data.reason == $REASON'
        check: the termination to record the reason given
```
