---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} shows the dashboard \"{title}\" in the sidebar for admins only"
---

# Business Action: Show a dashboard to admins only

The dashboard's settings: "Add to sidebar" on and "Admin-only" on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-show-for-admins
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: setSidebar
    body:
      titles:
        - $TITLE
      show: true
      adminOnly: true
    assert:
      - expr: '.data.done == true'
        check: the dashboard settings were saved
```
