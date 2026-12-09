---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a step to the automation that turns on the \"{light}\" again"
---

# Business Action: Add a step after taking control

Adds a "Turn on light" step for the light at the end of the steps.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-add-the-step-again
operations:
  - call:
      surface: web
      module: automations
      verb: addStepAgain
    body:
      light: $LIGHT
    assert:
      - expr: '.data.added == true'
        check: the step was added
```
