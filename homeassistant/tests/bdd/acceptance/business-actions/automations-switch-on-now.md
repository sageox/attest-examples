---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches on the \"{switch}\""
---

# Business Action: Switch on a switch now

Opens the switch's own dialog and switches it on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-switch-on-now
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
        check: the switch shows On
```
