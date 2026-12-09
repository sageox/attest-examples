---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be kept out of the dashboard \"{title}\" and returned to their dashboard"
---

# Verification: Kept out of a dashboard

Home Assistant 2026.11 refuses silently: the dashboard never draws and the person lands on their own dashboard.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-admin-kept-out-of-dashboard
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: keptOutOfDashboard
    body:
      title: $TITLE
    assert:
      - expr: '.data.contentNeverShown == true'
        check: the admin-only dashboard never showed to someone without admin rights
      - expr: '.data.onDashboard == true'
        check: they were returned to their own dashboard
```
