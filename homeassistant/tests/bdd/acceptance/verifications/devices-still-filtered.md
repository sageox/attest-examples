---
doc-audience: human
status: validated
aliases:
  verification:
    - "the devices list should still be filtered to the integration \"{integration}\" and the area \"{area_name}\""
---

# Verification: The devices list kept its filters

Reads the filter pane and the rows after coming back: the same integration and area are applied, no search is in place, and every device listed is in that area.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-still-filtered
operations:
  - call:
      surface: web
      module: devices
      verb: stillFiltered
    body:
      integration: $INTEGRATION
      area: $AREA_NAME
    assert:
      - expr: '.data.integration == true'
        check: the integration filter is still applied
      - expr: '.data.area == true'
        check: the area filter is still applied
      - expr: '.data.rowsInArea == true'
        check: with no search in place, the list still shows only devices in that area
```
