---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" with the card \"{card}\" and the views \"{first}\" and \"{second}\""
---

# Business Action: A dashboard with a card and two views

Creates the dashboard with two views; the card is the only card on the first view.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-editor-with-card-and-views
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: dashboardWithCards
    body:
      title: $TITLE
      cards:
        - $CARD
      views:
        - $FIRST
        - $SECOND
    assert:
      - expr: '.data.ready == true'
        check: the dashboard has its card and views
    exports:
      DASHBOARD_PATH: .data.path
      DASHBOARD_TITLE: .data.title
```
