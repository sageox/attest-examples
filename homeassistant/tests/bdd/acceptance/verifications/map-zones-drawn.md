---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the zones \"{first}\", \"{second}\" and \"{third}\" drawn on the map with their names"
---

# Verification: The zones are drawn with their names

Each zone's marker is on the map and carries the zone's name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: map-zones-drawn
operations:
  - call:
      surface: web
      module: map
      verb: zonesDrawn
    body:
      first: $FIRST
      second: $SECOND
      third: $THIRD
    assert:
      - expr: '.data.allDrawn == true'
        check: every zone is drawn on the map under its name
```
