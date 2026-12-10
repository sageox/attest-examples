---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the condition that the \"{switch}\" switch is on"
---

# Business Action: Only run while a switch is on

Adds the purpose-specific "Switch is on" condition and points it at the named switch.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-condition-switch-is-on
operations:
  - call:
      surface: web
      module: automations
      verb: addCondition
    body:
      search: "switch is on"
      choice: "Switch is on"
      target: $SWITCH
      kind: "Switch"
    assert:
      - expr: '.data.added == true'
        check: the automation only goes on while that switch is on
```
