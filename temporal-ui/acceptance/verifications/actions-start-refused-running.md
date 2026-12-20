---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} is told \"{id}\" is already running"
---

# Verification: The Start Workflow form refuses an ID that is already running

Reads the form's error alert: which workflow it says is already running,
and which workflow its "View the running workflow" link opens.

**Fails when:** there is no alert, it names another workflow, or it does not
link to the running one.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: actions-start-refused-running
operations:
  - call:
      surface: web
      module: actions
      verb: startRefusal
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.runningId == $ID'
        check: the form to say this workflow is already running
      - expr: '.data.linkedId == $ID'
        check: the form to link to the running workflow
```
