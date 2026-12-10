---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the entity \"{entity_name}\" from the entities list"
---

# Business Action: Open an entity from the list

Searches the entities list for the name and opens the row.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-open-from-list
operations:
  - call:
      surface: web
      module: entities
      verb: openFromList
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.opened == true'
        check: the entity's dialog opened
```
