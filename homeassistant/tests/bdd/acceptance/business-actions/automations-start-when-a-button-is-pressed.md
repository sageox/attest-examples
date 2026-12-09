---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts it when the \"{button}\" button is pressed"
---

# Business Action: Start the automation when a button is pressed

Adds the purpose-specific "Button pressed" trigger (the editor's default way
to react to a button since 2026.7) and points it at the named button.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-start-when-a-button-is-pressed
operations:
  - call:
      surface: web
      module: automations
      verb: addTrigger
    body:
      search: button pressed
      choice: Button pressed
      target: $BUTTON
      kind: Button
    assert:
      - expr: '.data.added == true'
        check: the automation starts when that button is pressed
```
