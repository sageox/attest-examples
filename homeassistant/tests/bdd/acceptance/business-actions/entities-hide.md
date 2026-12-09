---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} hides the entity \"{entity_name}\""
---

# Business Action: Hide an entity

The entity's settings: Visible off, Update.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-hide
operations:
  - call:
      surface: web
      module: entities
      verb: hide
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.changed == true'
        check: the entity was hidden
```
