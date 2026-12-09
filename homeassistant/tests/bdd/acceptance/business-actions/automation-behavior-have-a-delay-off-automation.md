---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that turns on the \"{light}\" when \"{trigger}\" turns on and turns it off again {seconds} seconds later"
---

# Business Action: Have an automation that turns a light off after a delay

Pasted as YAML into a new automation and saved: a State trigger (to on), turn on, a delay, turn off. Single mode, the default.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-delay-off-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "delay-off"
      light: $LIGHT
      trigger: $TRIGGER
      seconds: $SECONDS
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
