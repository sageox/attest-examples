---
doc-audience: human
status: validated
aliases:
  verification:
    - "the entity \"{entity_name}\" should still have its new name and entity ID after the reload"
---

# Verification: Name and ID after a reload

Reads the reloaded entities list without leaving it, and the entity in Home Assistant.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-still-renamed
operations:
  - call:
      surface: web
      module: entities
      verb: stillRenamed
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.listed == true'
        check: the list still shows the new name
      - expr: '.data.idKept == true'
        check: the entity keeps its new ID
```
