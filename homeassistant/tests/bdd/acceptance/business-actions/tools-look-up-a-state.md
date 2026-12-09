---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} looks up the state of the \"{entity}\""
---

# Business Action: Look up an entity's state

Tools > States, filtered by the name the person knows the entity by.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-look-up-a-state
operations:
  - call:
      surface: web
      module: tools
      verb: lookUpState
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.found == true'
        check: the entity is listed in Tools > States
```
