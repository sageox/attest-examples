---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that turns on the \"{light}\" when \"{trigger}\" turns on, if \"{condition}\" is on"
---

# Business Action: Have an automation with one trigger and one condition

One State trigger and one State condition: the half-built version the docs warn about, which works in one order only.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-trigger-and-condition-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "when-if"
      light: $LIGHT
      trigger: $TRIGGER
      condition: $CONDITION
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
