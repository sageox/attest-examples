---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that counts on \"{counter}\" when the \"{first}\", the \"{second}\" or the \"{third}\" turns on, triggering on each"
---

# Business Action: Have an automation that reacts to each of several lights

**Light turned on** over the three lights with **Trigger when: Each** (`behavior: each`, the default).

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-an-each-light-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "lights-turned-on"
      behavior: "each"
      counter: $COUNTER
      first: $FIRST
      second: $SECOND
      third: $THIRD
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
