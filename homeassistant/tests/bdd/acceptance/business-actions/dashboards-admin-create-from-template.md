---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a dashboard named \"{title}\" from the ready-made \"{template}\" dashboard"
---

# Business Action: Create a dashboard from a ready-made one

Settings > Dashboards > Add dashboard, then one of the ready-made dashboards Home Assistant offers, named by the owner.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-create-from-template
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: createFromTemplate
    body:
      title: $TITLE
      template: $TEMPLATE
    assert:
      - expr: '.data.created == true'
        check: the dashboard was created from the ready-made one
```
