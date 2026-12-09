---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan sets up Proximity for the zone \"{zone}\" following the GPS tracker \"{tracker}\" with a tolerance of \"{tolerance}\" meters"
---

# Business Action: Set up Proximity for a zone

Set up Proximity for a zone. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-proximity-for
operations:
  - call:
      surface: web
      module: voice-presence
      verb: proximityFor
    body:
      zone: $ZONE
      tracker: $TRACKER
      tolerance: $TOLERANCE
    assert:
      - expr: '.data.created == true'
        check: Home Assistant set up Proximity
      - expr: '.data.toleranceOk == true'
        check: the tolerance is the one asked for
```
