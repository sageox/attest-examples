---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the list \"{list}\" on the dashboard"
---

# Verification: dashboard-docs-list-gone

The Entity filter card with show_empty false is not drawn.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-docs-list-gone
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: listState
    body:
      list: $LIST
      present: false
    assert:
      - expr: '.data.matches == true'
        check: the empty list is gone from the dashboard
```
