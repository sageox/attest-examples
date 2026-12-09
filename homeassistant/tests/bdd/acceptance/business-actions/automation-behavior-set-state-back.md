---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets \"{entity}\" back to what it was from the States tool"
---

# Business Action: Put a state back from the States tool

Tools > States > Set state, with the state the entity had before this scenario first set it. For shared demo entities the next scenario relies on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-set-state-back
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: setStateInTools
    body:
      entity: $ENTITY
      state: "what it was"
    assert:
      - expr: '.data.set == true'
        check: Home Assistant reports the state it had before
```
