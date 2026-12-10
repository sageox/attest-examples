---
doc-audience: human
status: validated
aliases:
  verification:
    - "the proximity to the zone \"{zone}\" should read \"{direction}\" at about \"{meters}\" meters"
---

# Verification: The proximity readings

The proximity readings. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-proximity-reads
operations:
  - call:
      surface: web
      module: voice-presence
      verb: proximityReads
    body:
      zone: $ZONE
      direction: $DIRECTION
      meters: $METERS
    assert:
      - expr: '.data.matches == true'
        check: the proximity sensors show the expected direction and distance
```
