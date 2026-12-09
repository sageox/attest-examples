---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see every light of the \"{floor}\" in the automatic section"
---

# Verification: Every light of the floor is in the automatic section

Opens the dashboard fresh and compares the lights Home Assistant has in the rooms of the floor with the tiles the automatic section shows.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-floor-lights-shown
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: floorLightsShown
    body:
      floor: $FLOOR
    assert:
      - expr: '.data.all == true'
        check: the automatic section shows every light of the floor
```
