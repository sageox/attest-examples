---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the window \"{cover}\""
---

# Business Action: Open a window

Presses Open in the window's own dialog and waits for Home Assistant to report it open.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-open-window
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: setWindow
    body:
      cover: $COVER
      open: true
    assert:
      - expr: '.data.done == true'
        check: the window is open
```
