---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that turns on the \"{light}\" once \"{trigger}\" has been on for {seconds} seconds"
---

# Business Action: Have an automation with a "for at least" wait

A State trigger (to on) with **For at least** the given seconds, then turn on.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-for-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "for-on"
      light: $LIGHT
      trigger: $TRIGGER
      seconds: $SECONDS
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
