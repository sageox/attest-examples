---
doc-audience: human
status: validated
aliases:
  verification:
    - "the person \"{person}\" should still be away, with the passive zone \"{zone}\" only among the zones they are in"
---

# Verification: Away inside a passive zone

Away inside a passive zone. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-person-away-passive
operations:
  - call:
      surface: web
      module: voice-presence
      verb: personAwayInPassiveZone
    body:
      person: $PERSON
      zone: $ZONE
    assert:
      - expr: '.data.listedInZone == true'
        check: the passive zone is listed among the zones the person is in
      - expr: '.data.state == "not_home"'
        check: the passive zone did not become the person's place
      - expr: '.data.zonePassive == true'
        check: the zone is passive
```
