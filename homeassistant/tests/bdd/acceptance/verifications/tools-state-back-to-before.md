---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{entity}\" back to what it was in Tools"
---

# Verification: The state is what it was

The entity's row in Tools > States shows the state it had when this scenario first looked it up.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-state-back-to-before
operations:
  - call:
      surface: web
      module: tools
      verb: stateShown
    body:
      entity: $ENTITY
      state: "what it was"
    assert:
      - expr: '.data.matches == true'
        check: Tools shows the entity as it was before the test
```
