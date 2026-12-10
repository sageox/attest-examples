---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has an automation named \"{automation}\" that calls the script \"{script}\" and then turns on the \"{light}\""
---

# Business Action: Save an automation that calls a script directly

Saves an automation whose first step is the script's own action (it waits for the script) and whose next step turns on the light.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-have-caller-calls
operations:
  - call:
      surface: web
      module: script-flow
      verb: saveCallerAutomation
    body:
      automation: $AUTOMATION
      script: $SCRIPT
      light: $LIGHT
      how: "directly"
    assert:
      - expr: '.data.saved == true'
        check: "the automation was not saved"
```
