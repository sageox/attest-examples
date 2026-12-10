---
doc-audience: human
status: validated
aliases:
  fast:
    - "the window \"{cover}\" is closed"
---

# Business Action: The window is closed

Makes sure the window starts closed: if an earlier scenario left it open, presses Close in its own dialog.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-cards-window-is-closed
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: setWindow
    body:
      cover: $COVER
      open: false
    assert:
      - expr: '.data.done == true'
        check: the window starts closed
```
