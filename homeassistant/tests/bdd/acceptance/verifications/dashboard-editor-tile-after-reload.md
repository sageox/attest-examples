---
doc-audience: human
status: validated
aliases:
  verification:
    - "the tile card for \"{entity}\" should still be on the dashboard \"{title}\" after the reload"
---

# Verification: The tile survives a reload

Reads the dashboard as the reload left it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-tile-after-reload
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: tileOnDashboard
    body:
      entity: $ENTITY
      title: $TITLE
    assert:
      - expr: '.data.shown == true'
        check: the tile was saved and survived a reload
```
