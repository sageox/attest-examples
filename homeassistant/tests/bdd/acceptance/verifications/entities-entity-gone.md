---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the entity \"{entity_name}\" in the entities list"
---

# Verification: The entity is not listed

A fresh entities list, every status shown, searched for the name: no row.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-entity-gone
operations:
  - call:
      surface: web
      module: entities
      verb: entityGone
    body:
      entity: $ENTITY_NAME
      how: fresh
    assert:
      - expr: '.data.gone == true'
        check: the removed entity is not listed
```
