---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has switched off the \"{switch}\""
---

# Business Action: Switch off a switch

Opens the switch's own dialog and switches it off if it is on.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automations-switch-off
operations:
  - call:
      surface: web
      module: automations
      verb: setSwitch
    body:
      switch: $SWITCH
      on: "no"
    assert:
      - expr: '.data.done == true'
        check: the switch shows Off before the scenario goes on
```
