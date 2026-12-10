---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the Zones tab of the overview and selects \"{zone}\""
---

# Business Action: Select a zone in the map's overview

The overview beside the Map: its Zones tab, then the zone's row, which opens the zone's detail.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: map-open-zone-in-overview
operations:
  - call:
      surface: web
      module: map
      verb: openZoneInOverview
    body:
      zone: $ZONE
    assert:
      - expr: '.data.opened == true'
        check: the zone's detail opened
```
