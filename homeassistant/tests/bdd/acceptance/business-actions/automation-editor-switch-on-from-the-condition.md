---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches on the \"{switch}\" from the condition, without leaving the editor"
---

# Business Action: Switch on the device the condition names

Presses the device's chip in the condition row, which opens it over the editor, and switches it on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-switch-on-from-the-condition
operations:
  - call:
      surface: web
      module: automations
      verb: switchFromCondition
    body:
      switch: $SWITCH
      on: "yes"
    assert:
      - expr: '.data.done == true'
        check: the device shows On
```
