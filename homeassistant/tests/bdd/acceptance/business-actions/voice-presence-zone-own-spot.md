---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has a zone named \"{zone}\" at a spot of its own"
---

# Business Action: A zone at a spot of its own

A zone at a spot of its own. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-zone-own-spot
operations:
  - call:
      surface: web
      module: voice-presence
      verb: zoneAtOwnSpot
    body:
      zone: $ZONE
      passive: no
    assert:
      - expr: '.data.created == true'
        check: the zone exists in Home Assistant
      - expr: '.data.passive == false'
        check: the zone is an ordinary one
```
