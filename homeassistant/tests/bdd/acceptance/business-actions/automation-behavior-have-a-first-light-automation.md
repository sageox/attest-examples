---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that counts on \"{counter}\" when the \"{first}\", the \"{second}\" or the \"{third}\" turns on, triggering on the first"
---

# Business Action: Have an automation that reacts to the first of several lights

**Light turned on** over the three lights with **Trigger when: First** (`behavior: first`); the counter goes up by one per start. Queued, so no start is dropped as "already running".

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-first-light-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "lights-turned-on"
      behavior: "first"
      counter: $COUNTER
      first: $FIRST
      second: $SECOND
      third: $THIRD
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
