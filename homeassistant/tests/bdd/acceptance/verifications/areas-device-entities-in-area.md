---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see every entity of those devices in the area \"{area_name}\" in the entities list"
---

# Verification: The devices' entities are in the area too

The area page lists devices, not their entities (its Entities section is for entities linked to the area directly). Settings > Entities, searched per device, shows each of the devices' entities placed in the area: they follow their device.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: areas-device-entities-in-area
operations:
  - call:
      surface: web
      module: areas
      verb: entitiesInArea
    body:
      area: $AREA_NAME
    assert:
      - expr: '.data.allInArea == true'
        check: everything on those devices is in the room as well
```
