---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" with the cards \"{first}\" and \"{second}\""
---

# Business Action: A dashboard with two cards

Creates the dashboard and gives it one view holding the two cards, through the Raw configuration editor.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-editor-with-two-cards
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: dashboardWithCards
    body:
      title: $TITLE
      cards:
        - $FIRST
        - $SECOND
    assert:
      - expr: '.data.ready == true'
        check: the dashboard holds the two cards
    exports:
      DASHBOARD_PATH: .data.path
      DASHBOARD_TITLE: .data.title
```
