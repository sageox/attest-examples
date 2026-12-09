---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the entity \"{entity_name}\""
---

# Business Action: Remove an entity

The entity's settings > Delete, then the confirmation.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-remove
operations:
  - call:
      surface: web
      module: entities
      verb: removeEntity
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.removed == true'
        check: Home Assistant removed the entity
```
