---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be on the view \"{view}\" again"
---

# Verification: Back on the view

Reads the address and the cards on screen: back on the view the subview was opened from.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-view-on-view-again
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: viewShown
    body:
      view: $VIEW
    assert:
      - expr: '.data.shown == true'
        check: going back returns to the view the person came from
```
