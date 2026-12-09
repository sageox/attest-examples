---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that turns on the \"{device}\" and starts the timer \"{timer}\" as Home Assistant shuts down"
---

# Business Action: Have an automation that runs as Home Assistant shuts down

The **Home Assistant** trigger with **Shutdown**: turn on, then start the timer. A timer started this way is counting down at the moment Home Assistant stops, which a person cannot time by hand when a restart takes seconds.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-shutdown-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "shutdown-start"
      device: $DEVICE
      timer: $TIMER
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
