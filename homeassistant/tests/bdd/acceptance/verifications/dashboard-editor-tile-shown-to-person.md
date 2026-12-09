---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the tile card for \"{entity}\" on the dashboard \"{title}\""
---

# Verification: The tile card is on the dashboard

Reads the dashboard that is open.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-tile-shown-to-person
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: tileShownHere
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.shown == true'
        check: the tile card shows on the dashboard
```
