---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves an automation named \"{automation}\" that turns on the \"{light}\" when Home Assistant starts, if \"{sensor}\" is above {above}"
---

# Business Action: Save an automation that checks a threshold at startup

The docs' fix for "already past the threshold": a **Home Assistant** trigger with **Start**, and a numeric-state condition.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-save-a-startup-check-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "start-if-above"
      light: $LIGHT
      sensor: $SENSOR
      above: $ABOVE
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
