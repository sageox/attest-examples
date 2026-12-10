---
doc-audience: human
status: validated
aliases:
  fast:
    - "the household has a dashboard named \"{title}\""
---

# Business Action: The household has a dashboard

An administrator creates it (Settings > Dashboards, from scratch). Its title gets a per-run tag, handed to later steps of any persona as DASHBOARD_TITLE.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: profile-household-has-a-dashboard
operations:
  - call:
      surface: web
      module: dashboards
      verb: createDashboard
    body:
      title: $TITLE
    exports:
      DASHBOARD_TITLE: '.data.title'
    assert:
      - expr: '.data.created == true'
        check: the dashboard was created
```
