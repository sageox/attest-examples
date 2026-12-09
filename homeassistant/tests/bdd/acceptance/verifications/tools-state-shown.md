---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the state of the \"{entity}\" shown as \"{state}\" in Tools"
---

# Verification: The state shown in Tools

The entity's row in Tools > States shows that state.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-state-shown
operations:
  - call:
      surface: web
      module: tools
      verb: stateShown
    body:
      entity: $ENTITY
      state: $STATE
    assert:
      - expr: '.data.matches == true'
        check: Tools shows the entity in that state
```
