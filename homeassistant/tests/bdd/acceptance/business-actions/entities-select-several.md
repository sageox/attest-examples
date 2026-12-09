---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} selects the entities \"{first_entity}\", \"{second_entity}\" and \"{third_entity}\" in the entities list"
---

# Business Action: Select several entities

Notes which entities are disabled to begin with, then searches Entities for the word the three names share, enters selection mode and ticks each one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-select-several
operations:
  - call:
      surface: web
      module: entities
      verb: selectEntities
    body:
      first: $FIRST_ENTITY
      second: $SECOND_ENTITY
      third: $THIRD_ENTITY
    assert:
      - expr: '.data.selected == 3'
        check: the three rows are ticked
```
