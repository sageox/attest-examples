---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has a passive zone named \"{zone}\" at a spot of its own"
---

# Business Action: A passive zone at a spot of its own

A passive zone at a spot of its own. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-zone-passive
operations:
  - call:
      surface: web
      module: voice-presence
      verb: zoneAtOwnSpot
    body:
      zone: $ZONE
      passive: yes
    assert:
      - expr: '.data.created == true'
        check: the zone exists in Home Assistant
      - expr: '.data.passive == true'
        check: the zone is passive
```
