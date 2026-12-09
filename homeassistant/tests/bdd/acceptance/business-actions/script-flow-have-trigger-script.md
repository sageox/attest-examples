---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a script named \"{script}\" that sets the \"{light}\" to 90 percent if it can see a trigger and to 35 percent if not"
---

# Business Action: Save a script that looks for a trigger

Saves a script whose brightness template checks whether a trigger variable is defined.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-have-trigger-script
operations:
  - call:
      surface: web
      module: script-flow
      verb: saveTriggerScript
    body:
      script: $SCRIPT
      light: $LIGHT
    assert:
      - expr: '.data.saved == true'
        check: "the script was not saved"
```
