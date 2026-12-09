---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{light}\" off on its card without reloading the page"
---

# Verification: The card follows without a reload

The light card on the open dashboard turns to Off by itself.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-view-card-follows
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: lightCardShowsOff
    body:
      light: $LIGHT
    assert:
      - expr: '.data.off == true'
        check: the card followed the change made elsewhere without a reload
```
