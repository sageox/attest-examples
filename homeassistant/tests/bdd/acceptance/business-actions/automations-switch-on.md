---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has switched on the \"{switch}\""
---

# Business Action: Switch on a switch

Opens the switch's own dialog and switches it on if it is off.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automations-switch-on
operations:
  - call:
      surface: web
      module: automations
      verb: setSwitch
    body:
      switch: $SWITCH
      on: "yes"
    assert:
      - expr: '.data.done == true'
        check: the switch shows On before the scenario goes on
```
