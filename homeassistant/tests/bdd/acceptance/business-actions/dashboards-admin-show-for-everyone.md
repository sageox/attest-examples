---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} shows the dashboard \"{title}\" in the sidebar for everyone"
---

# Business Action: Show a dashboard to everyone

The dashboard's settings: "Add to sidebar" on and "Admin-only" off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-show-for-everyone
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: setSidebar
    body:
      titles:
        - $TITLE
      show: true
      adminOnly: false
    assert:
      - expr: '.data.done == true'
        check: the dashboard settings were saved
```
