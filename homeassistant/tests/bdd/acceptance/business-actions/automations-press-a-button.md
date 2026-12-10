---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} presses the \"{button}\" button"
---

# Business Action: Press a button

Opens the button's own dialog and presses it, the way an owner would from a
dashboard.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-press-a-button
operations:
  - call:
      surface: web
      module: automations
      verb: pressButton
    body:
      button: $BUTTON
    assert:
      - expr: '.data.pressed == true'
        check: the button was pressed
```
