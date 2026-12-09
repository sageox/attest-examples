---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the subview \"{subview}\""
---

# Business Action: Open a subview

Presses the button on the view that leads to the subview.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-view-open-subview
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: openSubview
    body:
      subview: $SUBVIEW
    assert:
      - expr: '.data.shown == true'
        check: the subview opened
```
