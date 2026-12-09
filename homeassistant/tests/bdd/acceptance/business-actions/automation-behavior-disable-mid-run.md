---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} disables the automation \"{automation}\" from its editor while it is still counting down"
---

# Business Action: Disable an automation in the middle of its run

Checks the automation still has a run going, then the editor's Menu > **Disable**.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-disable-mid-run
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: setEnabled
    body:
      automation: $AUTOMATION
      enabled: "no"
      waiting: "yes"
    assert:
      - expr: '.data.wasRunning == true'
        check: the automation was still in its run when it was disabled
      - expr: '.data.done == true'
        check: Home Assistant reports the automation off
```
