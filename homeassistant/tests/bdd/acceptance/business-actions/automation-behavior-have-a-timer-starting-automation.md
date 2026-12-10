---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that turns on the \"{light}\" and starts the timers \"{first}\" and \"{second}\" when \"{trigger}\" turns on"
---

# Business Action: Have an automation that starts two timers

The docs' replacement for a long delay: turn the light on and start a timer; another automation finishes the job when the timer does.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-timer-starting-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "start-timers"
      light: $LIGHT
      first: $FIRST
      second: $SECOND
      trigger: $TRIGGER
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
