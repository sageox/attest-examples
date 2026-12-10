---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that turns on the \"{light}\" when Home Assistant starts"
---

# Business Action: Have an automation started by Home Assistant starting

The **Home Assistant** trigger with **Start**, then turn on.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-startup-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "start"
      light: $LIGHT
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
