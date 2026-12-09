---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the entity \"{entity_name}\" marked as disabled in the entities list"
---

# Verification: Marked disabled

Settings > Entities, with every status shown and searched, lists the entity with the disabled status.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-marked-disabled
operations:
  - call:
      surface: web
      module: entities
      verb: markedDisabled
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.listed == true'
        check: the disabled entity is still listed
      - expr: '.data.disabled == true'
        check: Entities marks it as disabled
```
