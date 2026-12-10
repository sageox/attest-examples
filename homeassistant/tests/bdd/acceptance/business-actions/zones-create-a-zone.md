---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a zone named \"{zone_name}\" with a radius of \"{radius}\""
---

# Business Action: Create a zone

Settings > Areas, labels & zones > Zones > Add zone: the name (plus a per-run tag) and the radius in meters; the map keeps its default spot.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: zones-create-a-zone
operations:
  - call:
      surface: web
      module: zones
      verb: createZone
    body:
      name: $ZONE_NAME
      radius: $RADIUS
    assert:
      - expr: '.data.created == true'
        check: the zone is listed in Zones
```
