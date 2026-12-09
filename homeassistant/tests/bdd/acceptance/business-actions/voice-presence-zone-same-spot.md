---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan adds a zone named \"{zone}\" at the same spot as the zone \"{other}\""
---

# Business Action: A zone at the same spot as another

A zone at the same spot as another. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-zone-same-spot
operations:
  - call:
      surface: web
      module: voice-presence
      verb: zoneAtSameSpot
    body:
      zone: $ZONE
      other: $OTHER
    assert:
      - expr: '.data.created == true'
        check: the second zone exists in Home Assistant
```
