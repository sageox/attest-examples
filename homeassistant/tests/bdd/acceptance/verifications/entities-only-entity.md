---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see only the entity \"{entity_name}\" in the entities list"
---

# Verification: Only that entity in the entities list

Reads the entities list on screen, with its search, filters and grouping in place: this entity is the only one left.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-only-entity
operations:
  - call:
      surface: web
      module: entities
      verb: shownNow
    body:
      entity: $ENTITY_NAME
      only: yes
    assert:
      - expr: '.data.shown == true'
        check: the list narrows to exactly that entity
```
