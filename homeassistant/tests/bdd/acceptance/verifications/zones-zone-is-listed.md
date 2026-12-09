---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the zone \"{zone_name}\" in the zones list"
---

# Verification: The zone is listed

A fresh load of Zones lists the zone.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: zones-zone-is-listed
operations:
  - call:
      surface: web
      module: zones
      verb: zoneListed
    body:
      name: $ZONE_NAME
    assert:
      - expr: '.data.listed == true'
        check: the zone shows up in Zones
```
