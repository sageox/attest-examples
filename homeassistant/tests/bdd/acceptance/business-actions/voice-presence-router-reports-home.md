---
doc-audience: human
status: validated
aliases:
  primary:
    - "the router tracker \"{name}\" reports it is home"
---

# Business Action: Router tracker reports home

Router tracker reports home. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-router-reports-home
operations:
  - call:
      surface: web
      module: voice-presence
      verb: routerReports
    body:
      name: $NAME
      where: home
    assert:
      - expr: '.data.reported == true'
        check: Home Assistant took the new state
```
