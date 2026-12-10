---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the current state of the \"{entity}\", with its attributes"
---

# Verification: The state and its attributes

The entity's row in Tools > States shows its state, and its attributes (its name and unit) beside it. Whatever the state is: other scenarios may have changed it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-state-with-attributes
operations:
  - call:
      surface: web
      module: tools
      verb: currentState
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.hasState == true'
        check: Tools shows the entity's state
      - expr: '.data.hasAttributes == true'
        check: Tools shows the entity's attributes beside its state
```
