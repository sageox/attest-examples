---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" with a brightness slider for the \"{light}\""
---

# Business Action: A dashboard with a dimmer tile

Creates the dashboard with one view holding a tile card for the light, with
the brightness slider feature under it.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: harness-input-dashboard-with-dimmer
operations:
  - call:
      surface: web
      module: harness-input
      verb: dashboardWithDimmer
    body:
      title: $TITLE
      light: $LIGHT
    assert:
      - expr: '.data.ready == true'
        check: the dashboard holds the dimmer tile
```
