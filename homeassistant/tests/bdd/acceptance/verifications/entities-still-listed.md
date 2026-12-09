---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still see the entity \"{entity_name}\" in the entities list"
---

# Verification: Still in the Entities list

Settings > Entities, searched, still lists the entity: hiding is not deleting.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-still-listed
operations:
  - call:
      surface: web
      module: entities
      verb: listed
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.listed == true'
        check: the hidden entity is still managed in Entities
```
