---
aliases:
  fast:
    - "{persona} has Files and Write side by side"
---

# Files and Write side by side

Ada has opened Files and then Write, which Omarchy tiles left and right. Write,
opened last, is on the right and has the focus.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: two-apps
operations:
  - call: { surface: desktop, module: apps, verb: open }
    body:
      app: Files
    assert:
      - expr: '.data.opened == 1'
        check: Files opened
  - call: { surface: desktop, module: apps, verb: open }
    body:
      app: Write
    assert:
      - expr: '.data.opened == 1'
        check: Write opened
  - call: { surface: desktop, module: windows, verb: sideBySide }
    assert:
      - expr: '.data.windows == 2'
        check: Two windows are on the workspace
      - expr: '.data.tiled == true'
        check: Both are tiled
      - expr: '.data.focused == "right"'
        check: The focused window, Write, is the one on the right
```
