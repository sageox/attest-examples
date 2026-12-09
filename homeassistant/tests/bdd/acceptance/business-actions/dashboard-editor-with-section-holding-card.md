---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" with a section \"{heading}\" holding the card \"{card}\""
---

# Business Action: A dashboard with a section holding a card

Creates the dashboard with one view whose one section has the heading and the card.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-editor-with-section-holding-card
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: dashboardWithCards
    body:
      title: $TITLE
      heading: $HEADING
      cards:
        - $CARD
    assert:
      - expr: '.data.ready == true'
        check: the dashboard has the section and its card
    exports:
      DASHBOARD_PATH: .data.path
      DASHBOARD_TITLE: .data.title
```
