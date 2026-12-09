---
doc-audience: human
status: validated
aliases:
  verification:
    - "the home zone should still be at latitude \"{latitude}\" and longitude \"{longitude}\" with a radius of \"{radius}\" after the reload"
---

# Verification: The home zone kept its place and size

The home zone's own dialog, opened after the reload, and Home Assistant's home zone: both at the place with the radius.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: zones-home-is
operations:
  - call:
      surface: web
      module: zones
      verb: homeIs
    body:
      latitude: $LATITUDE
      longitude: $LONGITUDE
      radius: $RADIUS
    assert:
      - expr: '.data.shown == true'
        check: the home zone's dialog shows the place and radius
      - expr: '.data.saved == true'
        check: Home Assistant's home zone is there, that size
```
