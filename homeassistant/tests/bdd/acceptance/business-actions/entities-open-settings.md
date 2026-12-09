---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the settings of the entity \"{entity_name}\""
---

# Business Action: Open an entity's settings

Entities > the entity > Settings. Remembers its device and entity ID so the scenario can put them back.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-open-settings
operations:
  - call:
      surface: web
      module: entities
      verb: openEntitySettings
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.opened == true'
        check: the entity's settings opened
```
