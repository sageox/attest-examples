---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the dashboard \"{title}\" in the list of dashboards"
---

# Verification: The dashboard is not listed

A fresh load of Settings > Dashboards does not list the dashboard.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-admin-not-listed
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: listed
    body:
      title: $TITLE
    assert:
      - expr: '.data.listed == false'
        check: the deleted dashboard is no longer listed
```
