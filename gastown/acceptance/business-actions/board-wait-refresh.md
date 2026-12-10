---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} waits until the board refreshes on its own"
---

# Business Action: Wait for the board's own refresh

Touches nothing. Waits, up to 45 s, until the board's background refresh
(every 30 s, in a visible tab) has reached the browser, then until the
screen has settled.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: board-wait-refresh
operations:
  - call:
      surface: web
      module: board
      verb: waitForRefresh
    assert:
      - expr: '.data.refreshed == true'
        check: the board refreshed within 45 s
      - expr: '.data.visibility == "visible"'
        check: the tab was visible, as the refresh requires
      - expr: '.data.settled == true'
        check: the board settled after the refresh
```
