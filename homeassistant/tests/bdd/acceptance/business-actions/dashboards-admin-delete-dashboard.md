---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the dashboard \"{title}\""
---

# Business Action: Delete a dashboard

Finds the dashboard in Settings > Dashboards, opens its settings and deletes it, confirming when Home Assistant asks.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-delete-dashboard
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: deleteDashboard
    body:
      title: $TITLE
    assert:
      - expr: '.data.deleted == true'
        check: the dashboard left the list once deleted
```
