---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still be able to move between the views \"{first}\" and \"{second}\""
---

# Verification: Can move between the views

Presses each view's tab in turn, on the screen as it is, and sees that view's cards.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-view-moves-between-views
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: movesBetweenViews
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.first == true'
        check: the first view opens from its tab
      - expr: '.data.second == true'
        check: the second view opens from its tab
      - expr: '.data.narrow == true'
        check: it is Home Assistant's narrow, phone layout that was used
```
