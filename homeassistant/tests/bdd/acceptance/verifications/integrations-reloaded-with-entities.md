---
doc-audience: human
status: validated
aliases:
  verification:
    - "the integration \"{integration}\" should reload with its entities still in place"
---

# Verification: The entry reloaded with its entities

The entry row shows it loaded with its entities, and Home Assistant reports its sensor live.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-reloaded-with-entities
operations:
  - call:
      surface: web
      module: integrations
      verb: reloadedWithEntities
    body:
      integration: $INTEGRATION
    assert:
      - expr: '.data.loaded == true'
        check: the entry is loaded with its entities
      - expr: '.data.sensor == true'
        check: its sensor is live in Home Assistant
```
