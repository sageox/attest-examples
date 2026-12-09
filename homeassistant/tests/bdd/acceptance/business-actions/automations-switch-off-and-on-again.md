---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the \"{switch}\" off and on again"
---

# Business Action: Switch a switch off and on again

Switches it off, then on, from its own dialog: one fresh "turned on" moment.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-switch-off-and-on-again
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
        check: the switch shows Off
  - call:
      surface: web
      module: automations
      verb: setSwitch
    body:
      switch: $SWITCH
      on: "yes"
    assert:
      - expr: '.data.done == true'
        check: the switch shows On again
```
