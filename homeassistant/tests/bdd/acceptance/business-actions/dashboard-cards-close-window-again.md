---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} closes the window \"{cover}\" again"
---

# Business Action: Close the window again

Presses Close in the window's own dialog, leaving it as the scenario found it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-close-window-again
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
        check: the window is closed again
```
