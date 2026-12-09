---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has an automation named \"{automation}\" that starts when the \"{switch}\" turns on, sets the \"{own_light}\" the same way and then calls the script \"{script}\" without passing anything"
---

# Business Action: Save an automation with a trigger that calls the script

Saves an automation with a real state trigger; it applies the same trigger-checking template itself, then calls the script with no data.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-have-trigger-automation
operations:
  - call:
      surface: web
      module: script-flow
      verb: saveTriggerAutomation
    body:
      automation: $AUTOMATION
      switch: $SWITCH
      own_light: $OWN_LIGHT
      script: $SCRIPT
    assert:
      - expr: '.data.saved == true'
        check: "the automation was not saved"
```
