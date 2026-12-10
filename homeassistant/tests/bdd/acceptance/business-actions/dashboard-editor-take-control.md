---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} takes control of the dashboard \"{title}\""
---

# Business Action: Take control of a dashboard

Opens the dashboard, presses the pencil and chooses "Take control" in the options menu, starting with an empty dashboard.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-take-control
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: takeControl
    body:
      title: $TITLE
    assert:
      - expr: '.data.editing == true'
        check: the dashboard opened for editing after taking control
      - expr: '.data.empty == true'
        check: the dashboard started empty, as chosen
```
