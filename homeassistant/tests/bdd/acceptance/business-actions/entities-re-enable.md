---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} re-enables the entity \"{entity_name}\""
---

# Business Action: Re-enable an entity

The entity's settings: Enabled on, Update. Puts the demo entity back as the scenario found it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-re-enable
operations:
  - call:
      surface: web
      module: entities
      verb: enable
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.changed == true'
        check: the entity was enabled again
```
