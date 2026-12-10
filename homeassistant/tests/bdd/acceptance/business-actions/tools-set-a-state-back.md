---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets the state of the \"{entity}\" back to what it was"
---

# Business Action: Set a state back

Tools > States > Set state, with the state this scenario looked up before changing it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-set-a-state-back
operations:
  - call:
      surface: web
      module: tools
      verb: setStateTemporarily
    body:
      entity: $ENTITY
      state: "what it was"
    assert:
      - expr: '.data.set == true'
        check: the list shows the state it had before
```
