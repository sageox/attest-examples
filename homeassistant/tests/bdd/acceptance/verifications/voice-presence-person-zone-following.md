---
doc-audience: human
status: validated
aliases:
  verification:
    - "the person \"{person}\" should be in the zone \"{zone}\", following the tracker \"{tracker}\""
---

# Verification: The person's place

The person's place. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-person-zone-following
operations:
  - call:
      surface: web
      module: voice-presence
      verb: personIs
    body:
      person: $PERSON
      where: zone
      zone: $ZONE
      tracker: $TRACKER
    assert:
      - expr: '.data.matches == true'
        check: the person is in the place the trackers imply
      - expr: '.data.followsTracker == true'
        check: Home Assistant follows the named tracker, with its coordinates and zones
```
