---
doc-audience: human
status: validated
aliases:
  verification:
    - "the entity ID of the \"{entity}\" should leave out the area \"{area}\""
---

# Verification: The new entity ID leaves the area out

The entity's ID as Home Assistant reports it: it does not include the area's name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entity-id-format-id-leaves-area-out
operations:
  - call:
      surface: web
      module: entity-id-format
      verb: entityIdOf
    body:
      entity: $ENTITY
      area: $AREA
    assert:
      - expr: '.data.found == true'
        check: exactly one entity has that name
      - expr: '.data.includesArea == false'
        check: the new entity ID follows the chosen format, without the area
```
