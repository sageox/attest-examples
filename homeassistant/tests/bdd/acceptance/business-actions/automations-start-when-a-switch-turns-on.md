---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts it when the \"{switch}\" switch turns on"
---

# Business Action: Start the automation when a switch turns on

Adds the purpose-specific "Switch turned on" trigger and points it at the named switch.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-start-when-a-switch-turns-on
operations:
  - call:
      surface: web
      module: automations
      verb: addTrigger
    body:
      search: "switch turned on"
      choice: "Switch turned on"
      target: $SWITCH
      kind: "Switch"
    assert:
      - expr: '.data.added == true'
        check: the automation starts when that switch turns on
```
