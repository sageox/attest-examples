---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{person}\" on the zone \"{zone}\" on the map"
---

# Verification: The person is drawn on the zone

On a freshly opened Map, the person's marker sits on the zone's center marker, and the overview's People tab says they are in that zone.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: map-person-on-zone
operations:
  - call:
      surface: web
      module: map
      verb: onZone
    body:
      person: $PERSON
      zone: $ZONE
    assert:
      - expr: '.data.onZone == true'
        check: the person is drawn on the zone and listed as in it
```
