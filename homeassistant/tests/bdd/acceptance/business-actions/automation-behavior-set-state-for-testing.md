---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets \"{entity}\" to \"{state}\" from the States tool for testing"
---

# Business Action: Set a state from the States tool

Tools > States > Set state: changes only Home Assistant's record of the entity, the docs' way to simulate a trigger or a device dropping off. The state it had first is kept.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-set-state-for-testing
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: setStateInTools
    body:
      entity: $ENTITY
      state: $STATE
    assert:
      - expr: '.data.set == true'
        check: Home Assistant reports the new state
```
