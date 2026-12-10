---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} shows the entity \"{entity_name}\" again"
---

# Business Action: Show an entity again

The entity's settings: Visible on, Update. Puts the demo entity back as the scenario found it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-show-again
operations:
  - call:
      surface: web
      module: entities
      verb: show
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.visible == true'
        check: the entity is visible again
```
