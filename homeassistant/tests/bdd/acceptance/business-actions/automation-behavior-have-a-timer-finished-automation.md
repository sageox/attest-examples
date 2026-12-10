---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that turns off the \"{device}\" when the timer \"{timer}\" finishes"
---

# Business Action: Have an automation started by "Timer finished"

The **Timer finished** trigger (`timer.finished`) for that one timer, then turn off.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-timer-finished-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "timer-finished-off"
      device: $DEVICE
      timer: $TIMER
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
