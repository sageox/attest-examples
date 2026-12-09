---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns off the automation \"{automation}\" from the Actions tool, letting its running actions finish, while it is still counting down"
---

# Business Action: Turn an automation off and let its run finish

Tools > Actions: **Automation: Turn off** with **Stop actions** off (`stop_actions: false`), while a run is still going.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-turn-off-letting-run-finish
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: turnOffLettingRunFinish
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.wasRunning == true'
        check: the automation was still in its run
      - expr: '.data.ran == true'
        check: Home Assistant performed the action
      - expr: '.data.off == true'
        check: Home Assistant reports the automation off
```
