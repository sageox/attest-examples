---
doc-audience: human
status: validated
aliases:
  primary:
    - "the GPS tracker \"{name}\" reports it is away"
---

# Business Action: GPS tracker reports away

GPS tracker reports away. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-gps-reports-away
operations:
  - call:
      surface: web
      module: voice-presence
      verb: gpsReports
    body:
      name: $NAME
      where: away
    assert:
      - expr: '.data.reported == true'
        check: Home Assistant took the new position
```
