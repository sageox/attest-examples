---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} makes the dashboard \"{title}\" the default for everyone"
---

# Business Action: Make a dashboard the default for everyone

Settings > Dashboards: searches the list for the dashboard and chooses "Set as default" in its row's menu.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-set-household-default
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: setHouseholdDefault
    body:
      title: $TITLE
    assert:
      - expr: '.data.isDefault == true'
        check: the list marks the dashboard as the default
```
