---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets the speed to {percent} percent"
---

# Business Action: Set the speed field

Ticks the action's Percentage field and types the value.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-set-the-fan-speed
operations:
  - call:
      surface: web
      module: tools
      verb: setField
    body:
      field: "Percentage"
      value: $PERCENT
    assert:
      - expr: '.data.set == true'
        check: the speed field holds the value
```
