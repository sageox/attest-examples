---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the entity \"{entity_name}\" in the entities list, with an entity ID that matches the new name"
---

# Verification: The entity ID follows the new name

Searches Entities for the new name, then reads the entity's ID in Home Assistant: it contains the new name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-entity-id-follows
operations:
  - call:
      surface: web
      module: devices
      verb: entityIdFollows
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.listed == true'
        check: the entity is listed under the new name
      - expr: '.data.matches == true'
        check: its entity ID is made from the new name
```
