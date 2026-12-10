---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the script \"{script}\" to turn off the \"{light}\" as well"
---

# Business Action: Add a step to a saved script

Opens the saved script in the visual editor and adds another "Turn off light"
step aimed at the light. Saving is the next step.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-add-a-step
operations:
  - call:
      surface: web
      module: scripts
      verb: addTurnOff
    body:
      script: $SCRIPT
      light: $LIGHT
    assert:
      - expr: '.data.added == true'
        check: the script has the new step
```
