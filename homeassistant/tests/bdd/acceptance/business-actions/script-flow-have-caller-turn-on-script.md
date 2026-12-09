---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has an automation named \"{automation}\" that starts the script \"{script}\" with Turn on script and then turns on the \"{light}\""
---

# Business Action: Save an automation that starts a script with Turn on script

Saves an automation whose first step is Turn on script (it starts the script in the background) and whose next step turns on the light.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-have-caller-turn-on-script
operations:
  - call:
      surface: web
      module: script-flow
      verb: saveCallerAutomation
    body:
      automation: $AUTOMATION
      script: $SCRIPT
      light: $LIGHT
      how: "background"
    assert:
      - expr: '.data.saved == true'
        check: "the automation was not saved"
```
