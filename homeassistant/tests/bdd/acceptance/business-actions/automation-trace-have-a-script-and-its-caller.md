---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a script named \"{script_name}\" that turns off the \"{device}\", and an automation named \"{automation_name}\" that runs it"
---

# Business Action: Have a script and an automation that runs it

A saved script that turns the device off, then a saved automation whose only step runs that script. Both pasted as YAML; both names get a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-trace-have-a-script-and-its-caller
operations:
  - call:
      surface: web
      module: automations
      verb: haveScriptAndCaller
    body:
      script: $SCRIPT_NAME
      device: $DEVICE
      automation: $AUTOMATION_NAME
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the script and the automation
```
