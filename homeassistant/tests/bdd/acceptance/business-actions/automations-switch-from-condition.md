---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches off the \"{switch}\" from the condition, without leaving the editor"
---

# Business Action: Switch off the switch the condition names

Presses the switch's chip in the condition row, which opens the switch over the editor, and switches it off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-switch-from-condition
operations:
  - call:
      surface: web
      module: automations
      verb: switchFromCondition
    body:
      switch: $SWITCH
      on: "no"
    assert:
      - expr: '.data.done == true'
        check: the switch shows Off
```
