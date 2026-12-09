---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the cards of the view \"{view}\""
---

# Verification: The view's cards are showing

Reads the address and the cards on screen: the view's own card is there.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-view-view-shown
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: viewShown
    body:
      view: $VIEW
    assert:
      - expr: '.data.shown == true'
        check: the view's cards are on screen
```
