---
doc-audience: human
status: validated
aliases:
  verification:
    - "the entity \"{entity_name}\" should no longer be available in Home Assistant"
---

# Verification: No longer available

Reads Home Assistant's states (REST, read-only): once the integration reloads after the change (Home Assistant waits 30 s), the entity is gone or unavailable.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-no-longer-available
operations:
  - call:
      surface: web
      module: entities
      verb: unavailable
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.gone == true'
        check: a disabled entity stops being available
```
