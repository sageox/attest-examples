---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" with the sections \"{first}\" and \"{second}\", each with a card, open for editing"
---

# Business Action: Has a dashboard with two sections, open for editing

Makes the dashboard (with a random tag) through Settings > Dashboards, fills it in the Raw configuration editor with one section per name, each a heading and a tile card, and opens it in edit mode.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-editor-with-two-sections
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: dashboardWithSections
    body:
      title: $TITLE
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.editing == true'
        check: the dashboard is open in edit mode
```
