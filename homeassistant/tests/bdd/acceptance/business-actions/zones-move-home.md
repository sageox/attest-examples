---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves the home location to latitude \"{latitude}\" and longitude \"{longitude}\""
---

# Business Action: Move the home location

Zones > the home zone's pencil > the Latitude and Longitude fields > Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: zones-move-home
operations:
  - call:
      surface: web
      module: zones
      verb: moveHome
    body:
      latitude: $LATITUDE
      longitude: $LONGITUDE
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the new location
```
