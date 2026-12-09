---
doc-audience: human
status: validated
aliases:
  verification:
    - "the zone \"{zone_name}\" should still have a radius of \"{radius}\" after the reload"
---

# Verification: The radius is kept

After the reload the zone's form shows the new radius, and Home Assistant's zone entity reports it (REST, read-only).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: zones-zone-radius-kept
operations:
  - call:
      surface: web
      module: zones
      verb: zoneRadius
    body:
      name: $ZONE_NAME
      radius: $RADIUS
    assert:
      - expr: '.data.matches == true'
        check: the zone kept the size it was given
```
