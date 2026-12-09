---
doc-audience: human
status: validated
aliases:
  verification:
    - "the entity \"{entity_name}\" should still be gone after the reload"
---

# Verification: The entity stays gone

The page the reload drew: the entity is not listed, and Home Assistant's registry no longer holds it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-still-gone
operations:
  - call:
      surface: web
      module: entities
      verb: entityGone
    body:
      entity: $ENTITY_NAME
      how: after-reload
    assert:
      - expr: '.data.gone == true'
        check: the entity did not come back
```
