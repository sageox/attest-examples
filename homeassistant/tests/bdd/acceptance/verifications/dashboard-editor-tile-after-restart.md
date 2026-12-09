---
doc-audience: human
status: validated
aliases:
  verification:
    - "the tile card for \"{entity}\" should still be on the dashboard \"{title}\" after the restart"
---

# Verification: The tile survives a restart

Once Home Assistant is back, a fresh load of the dashboard still shows the tile.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-tile-after-restart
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
        check: the tile survived a restart of Home Assistant
```
