---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} clears the search and filters the devices list to the integration \"{integration}\" and the area \"{area_name}\""
---

# Business Action: Filter the devices list

Clears the search field with its clear button, opens the filter pane if it is closed, then ticks the integration and the area (the scenario's own, by its per-run name).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: devices-filter-the-list
operations:
  - call:
      surface: web
      module: devices
      verb: filterTo
    body:
      integration: $INTEGRATION
      area: $AREA_NAME
    assert:
      - expr: '.data.filtered == true'
        check: both filters are applied
```
