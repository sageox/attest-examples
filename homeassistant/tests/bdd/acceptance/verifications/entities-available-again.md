---
doc-audience: human
status: validated
aliases:
  verification:
    - "the entity \"{entity_name}\" should be available again in Home Assistant"
---

# Verification: Available again

Reads Home Assistant's states (REST, read-only): after re-enabling and the integration's reload, the entity is back.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-available-again
operations:
  - call:
      surface: web
      module: entities
      verb: availableAgain
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.back == true'
        check: re-enabling brings the entity back
```
