---
doc-audience: human
status: validated
aliases:
  verification:
    - "the proximity to the zone \"{zone}\" should be about \"{meters}\" meters"
---

# Verification: The proximity distance

The proximity distance. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-proximity-distance
operations:
  - call:
      surface: web
      module: voice-presence
      verb: proximityReads
    body:
      zone: $ZONE
      meters: $METERS
    assert:
      - expr: '.data.matches == true'
        check: the proximity distance is not what the tracker implies
```
