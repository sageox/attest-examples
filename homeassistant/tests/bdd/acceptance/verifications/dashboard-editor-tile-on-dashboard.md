---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the tile card for \"{entity}\" on the dashboard \"{title}\" after opening it again"
---

# Verification: The changed tile is on the dashboard

A fresh load of the dashboard shows the tile for the new light.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-tile-on-dashboard
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: tileOnDashboard
    body:
      entity: $ENTITY
      title: $TITLE
      fresh: true
    assert:
      - expr: '.data.shown == true'
        check: the edited tile was saved on the dashboard
```
