---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} tries to open the dashboard \"{title}\" from its address"
---

# Business Action: Try to open a dashboard from its address

Goes to the dashboard's address (handed over by the step that made it), as a bookmark or shared link would.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-try-open-shared-dashboard
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: tryOpenDashboard
    body:
      title: $TITLE
      path: $DASHBOARD_PATH
      shown: $DASHBOARD_TITLE
    assert:
      - expr: '.data.title != ""'
        check: the attempt was made
```
