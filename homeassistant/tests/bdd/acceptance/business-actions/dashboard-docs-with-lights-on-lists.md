---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a dashboard named \"{title}\" with two lists of the lights left on, one that hides when empty"
---

# Business Action: dashboard-docs-with-lights-on-lists

Creates the dashboard with a tile for each demo light and two Entity filter cards that list lights in the state on; the second sets show_empty to false.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-docs-with-lights-on-lists
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: dashboardFor
    body:
      title: $TITLE
      kind: lights-on-lists
    assert:
      - expr: '.data.ready == true'
        check: the dashboard with both lists was made
```
