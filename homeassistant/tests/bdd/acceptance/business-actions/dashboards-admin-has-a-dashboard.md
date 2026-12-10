---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\""
---

# Business Action: Has a dashboard

Creates the named dashboard from scratch through Settings > Dashboards (with a random tag, since the instance is shared) and opens it.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboards-admin-has-a-dashboard
operations:
  - call:
      surface: web
      module: dashboards
      verb: createDashboard
    body:
      title: $TITLE
    assert:
      - expr: '.data.created == true'
        check: the dashboard exists for the rest of the scenario
    exports:
      DASHBOARD_PATH: .data.path
      DASHBOARD_TITLE: .data.title
```
