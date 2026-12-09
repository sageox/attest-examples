---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" made from the ready-made \"{template}\" dashboard"
---

# Business Action: Has a dashboard made from a ready-made one

Creates the dashboard from a ready-made one through Settings > Dashboards (with a random tag, since the instance is shared). Home Assistant keeps such a dashboard up to date by itself until someone takes control of it.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-editor-from-ready-made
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
        check: the dashboard exists for the rest of the scenario
```
