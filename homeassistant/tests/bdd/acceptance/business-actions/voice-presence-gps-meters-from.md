---
doc-audience: human
status: validated
aliases:
  primary:
    - "the GPS tracker \"{name}\" reports it is \"{meters}\" meters from the zone \"{zone}\""
---

# Business Action: GPS tracker reports a distance from a zone

GPS tracker reports a distance from a zone. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-gps-meters-from
operations:
  - call:
      surface: web
      module: voice-presence
      verb: gpsMetersFrom
    body:
      name: $NAME
      zone: $ZONE
      meters: $METERS
    assert:
      - expr: '.data.reported == true'
        check: Home Assistant took the new position
```
