---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a dashboard named \"{title}\" whose tile for the kitchen light opens details on a tap, toggles from its icon and acts on hold"
---

# Business Action: dashboard-docs-with-tile-actions

Creates the dashboard with a Kitchen Lights tile: tap opens details, icon tap toggles, hold switches on the Bed Light; plus plain tiles for those two.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-docs-with-tile-actions
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: dashboardFor
    body:
      title: $TITLE
      kind: tile-actions
    assert:
      - expr: '.data.ready == true'
        check: the dashboard with the tile was made
```
