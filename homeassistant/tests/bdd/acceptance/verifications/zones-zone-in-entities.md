---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the zone \"{zone_name}\" in the entities list"
---

# Verification: The zone is an entity

Settings > Entities, searched for the zone, lists it: automations and people can use it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: zones-zone-in-entities
operations:
  - call:
      surface: web
      module: zones
      verb: zoneInEntities
    body:
      name: $ZONE_NAME
    assert:
      - expr: '.data.listed == true'
        check: the zone exists as an entity
```
