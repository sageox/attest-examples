---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the entity \"{entity_name}\" is no longer provided by any integration"
---

# Verification: Nothing provides the entity

The entities list marks it "Not provided", and its settings offer Delete (Home Assistant allows deleting only an entity nothing provides).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-not-provided
operations:
  - call:
      surface: web
      module: entities
      verb: notProvided
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.markedNotProvided == true'
        check: the entities list says nothing provides it
      - expr: '.data.canDelete == true'
        check: its settings let Jordan delete it
```
