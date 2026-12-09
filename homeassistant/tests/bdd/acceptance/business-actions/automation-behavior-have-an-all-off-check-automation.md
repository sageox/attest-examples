---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that counts on \"{counter}\" when \"{trigger}\" turns on, if all of the \"{first}\", the \"{second}\" and the \"{third}\" are off"
---

# Business Action: Have an automation with an "all of them" condition

A State trigger, and the **Light is off** condition over the three lights with **Condition passes if: All**.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-an-all-off-check-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "all-lights-off"
      counter: $COUNTER
      trigger: $TRIGGER
      first: $FIRST
      second: $SECOND
      third: $THIRD
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
