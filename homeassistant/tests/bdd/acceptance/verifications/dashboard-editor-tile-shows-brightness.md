---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see a tile for \"{entity}\" showing its current brightness on the dashboard \"{title}\""
---

# Verification: The tile shows the brightness

The new tile reads the brightness Home Assistant reports for the light.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-tile-shows-brightness
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: tileShowsBrightness
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.shown == true'
        check: the tile for the light is on the dashboard
      - expr: '.data.matches == true'
        check: the tile reads the brightness Home Assistant reports for the light
```
