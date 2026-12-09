---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a dashboard named \"{title}\""
---

# Business Action: Create a dashboard

Settings > Dashboards > Add dashboard > New dashboard from scratch, then opens
it from the sidebar. The driver appends a short random tag to the title so a
dashboard left by an earlier run can never satisfy later checks.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-create-a-dashboard
operations:
  - call:
      surface: web
      module: dashboards
      verb: createDashboard
    body:
      title: $TITLE
    assert:
      - expr: '.data.created == true'
        check: the new dashboard was created and opened from the sidebar
```
