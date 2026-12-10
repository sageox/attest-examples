---
aliases:
  fast:
    - "{persona} has {app} open"
    - "{persona} has the {app} open"
---

# An app is open

Ada has pressed the app's keybinding and its window is on her desktop, focused.
Files and Write take a tile; the Calculator floats.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: app-open
operations:
  - call: { surface: desktop, module: apps, verb: open }
    body:
      app: $APP
    assert:
      - expr: '.data.opened == 1'
        check: One window of the app opened
      - expr: '.data.focused == true'
        check: It has the focus
```
