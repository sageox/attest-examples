---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} searches the devices list for the area \"{area_name}\""
---

# Business Action: Search the devices list for an area

Settings > Devices, then types the area's name (with the scenario's per-run tag) in the search field.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: devices-search-for-an-area
operations:
  - call:
      surface: web
      module: devices
      verb: searchForArea
    body:
      area: $AREA_NAME
    assert:
      - expr: '.data.searched == true'
        check: the search was typed
```
