---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} disables the entity \"{entity_name}\""
---

# Business Action: Disable an entity

The entity's settings: Enabled off, Update, confirming if asked.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-disable
operations:
  - call:
      surface: web
      module: entities
      verb: disable
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.changed == true'
        check: the entity was disabled
```
