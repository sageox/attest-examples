---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has loaded the resource \"{card}\" and a dashboard named \"{title}\" with the custom card \"{custom_card}\" and a tile card for the light \"{light}\""
---

# Business Action: A resource and a dashboard that uses it

Removes any resource for the card an earlier run left on this instance, adds
this run's resource, and makes a dashboard holding the custom card and the
light's tile. The custom card is seen working before anything is removed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-resources-with-dashboard
operations:
  - call:
      surface: web
      module: dashboard-resources
      verb: resourceWithDashboard
    body:
      card: $CARD
      title: $TITLE
      light: $LIGHT
    assert:
      - expr: '.data.working == true'
        check: the custom card works before its resource is removed
    exports:
      DASHBOARD_PATH: .data.path
      DASHBOARD_TITLE: .data.title
```
