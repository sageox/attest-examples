---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has the dashboards \"{first}\" and \"{second}\""
---

# Business Action: Has two dashboards

Creates both dashboards from scratch through Settings > Dashboards, each with a random tag, since the instance is shared.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboards-admin-has-two-dashboards
operations:
  - call:
      surface: web
      module: dashboards
      verb: createDashboard
    body:
      title: $FIRST
    assert:
      - expr: '.data.created == true'
        check: the first dashboard exists for the rest of the scenario
  - call:
      surface: web
      module: dashboards
      verb: createDashboard
    body:
      title: $SECOND
    assert:
      - expr: '.data.created == true'
        check: the second dashboard exists for the rest of the scenario
```
