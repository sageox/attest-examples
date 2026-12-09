---
doc-audience: human
status: validated
aliases:
  primary:
    - "the GPS tracker \"{name}\" reports it is in the zone \"{zone}\""
---

# Business Action: GPS tracker reports a zone

GPS tracker reports a zone. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-gps-reports-zone
operations:
  - call:
      surface: web
      module: voice-presence
      verb: gpsReports
    body:
      name: $NAME
      where: zone
      zone: $ZONE
    assert:
      - expr: '.data.reported == true'
        check: Home Assistant took the new position
```
