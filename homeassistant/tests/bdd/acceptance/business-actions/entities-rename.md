---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the entity \"{entity_name}\" to \"{new_name}\""
---

# Business Action: Give an entity a name of its own

In the open settings: turns off "Main entity of the device" if it is on, then types the new name (per-run tag). Nothing is saved yet.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-rename
operations:
  - call:
      surface: web
      module: entities
      verb: renameEntity
    body:
      entity: $ENTITY_NAME
      to: $NEW_NAME
    assert:
      - expr: '.data.named == true'
        check: the new name is typed
```
