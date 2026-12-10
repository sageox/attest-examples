---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" with the views \"{first}\" and \"{second}\" and a subview \"{subview}\""
---

# Business Action: Has a dashboard with two views and a subview

Makes the dashboard (with a random tag) and fills it in the Raw configuration editor: one tile per view, and on the second view a button that opens the subview.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-view-with-views-and-subview
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: dashboardWithViewsAndSubview
    body:
      title: $TITLE
      first: $FIRST
      second: $SECOND
      subview: $SUBVIEW
    assert:
      - expr: '.data.ready == true'
        check: the dashboard has its views and subview
```
