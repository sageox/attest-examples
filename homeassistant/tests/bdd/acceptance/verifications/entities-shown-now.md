---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the entity \"{entity_name}\" in the entities list"
---

# Verification: An entity in the entities list as it stands

Reads the entities list on screen, with its search and filters in place.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-shown-now
operations:
  - call:
      surface: web
      module: entities
      verb: shownNow
    body:
      entity: $ENTITY_NAME
      only: no
    assert:
      - expr: '.data.shown == true'
        check: the entity is in the list
```
