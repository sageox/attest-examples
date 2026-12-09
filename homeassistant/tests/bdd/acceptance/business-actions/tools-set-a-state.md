---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} temporarily sets the state of the \"{entity}\" to \"{state}\" for testing"
---

# Business Action: Set a state for testing

Tools > States > Set state. This changes Home Assistant's own record of the
entity, not the device, until something writes it again: a scenario that sets
a state sets it back before it ends, since the instance is shared.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-set-a-state
operations:
  - call:
      surface: web
      module: tools
      verb: setStateTemporarily
    body:
      entity: $ENTITY
      state: $STATE
    assert:
      - expr: '.data.set == true'
        check: the list shows the state that was set
```
