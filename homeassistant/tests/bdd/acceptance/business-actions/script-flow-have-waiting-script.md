---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a script named \"{script}\" that turns on the \"{light}\", waits for the \"{switch}\" to be on and then fails"
---

# Business Action: Save a script that waits, then fails

Saves a YAML script: light on, wait until the switch is on (the owner's hand on the script), then a thermostat call Home Assistant rejects.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-have-waiting-script
operations:
  - call:
      surface: web
      module: script-flow
      verb: saveWaitingScript
    body:
      script: $SCRIPT
      light: $LIGHT
      switch: $SWITCH
    assert:
      - expr: '.data.saved == true'
        check: "the script was not saved"
```
