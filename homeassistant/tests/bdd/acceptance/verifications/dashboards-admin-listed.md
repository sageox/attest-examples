---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the dashboard \"{title}\" in the list of dashboards"
---

# Verification: The dashboard is listed

A fresh load of Settings > Dashboards lists the dashboard by its name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-admin-listed
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: listed
    body:
      title: $TITLE
    assert:
      - expr: '.data.listed == true'
        check: the dashboard is in the list of dashboards
```
