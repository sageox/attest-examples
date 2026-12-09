---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the entity \"{entity_name}\" back the way it was"
---

# Business Action: Put the entity back

Opens the entity's settings again: Main entity of the device back on, the original entity ID typed back, Update. Undoes the scenario for every other one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-put-back
operations:
  - call:
      surface: web
      module: entities
      verb: putBack
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.restored == true'
        check: the settings were saved
```
