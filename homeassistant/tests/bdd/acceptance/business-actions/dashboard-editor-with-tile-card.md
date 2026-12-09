---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" with a tile card for the light \"{light}\""
---

# Business Action: A dashboard with a tile card

Creates the dashboard with one view holding a tile card for the light. Its address is handed to later steps, including another person's.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-editor-with-tile-card
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: dashboardWithCards
    body:
      title: $TITLE
      cards:
        - $LIGHT
    assert:
      - expr: '.data.ready == true'
        check: the dashboard holds the tile card
    exports:
      DASHBOARD_PATH: .data.path
      DASHBOARD_TITLE: .data.title
```
