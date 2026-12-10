---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} goes back from the subview"
---

# Business Action: Go back from a subview

Presses the back arrow a subview shows in place of the view tabs.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-view-go-back
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: goBack
    assert:
      - expr: '.data.pressed == true'
        check: the back arrow was pressed
```
