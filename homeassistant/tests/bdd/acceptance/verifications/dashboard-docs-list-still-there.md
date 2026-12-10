---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the list \"{list}\" still on the dashboard with no lights in it"
---

# Verification: dashboard-docs-list-still-there

The Entity filter card is drawn and has no rows.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-docs-list-still-there
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: listState
    body:
      list: $LIST
      present: true
    assert:
      - expr: '.data.matches == true'
        check: the empty list stayed on the dashboard
```
