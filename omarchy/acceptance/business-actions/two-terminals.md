---
aliases:
  fast:
    - "{persona} has two terminals side by side"
---

# Two terminals side by side

Ada has opened two terminals, which Omarchy tiles left and right. The first
shows the system summary (`fastfetch`) so the two can be told apart in a
screenshot; the second, on the right, has the focus.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: two-terminals
operations:
  - call: { surface: desktop, module: terminal, verb: open }
    assert:
      - expr: '.data.opened == 1'
        check: The first terminal opened
  - call: { surface: desktop, module: terminal, verb: run }
    body:
      command: fastfetch
    assert:
      - expr: '.data.typed == "fastfetch"'
        check: The first terminal shows the system summary
  - call: { surface: desktop, module: terminal, verb: open }
    assert:
      - expr: '.data.opened == 1'
        check: The second terminal opened
  - call: { surface: desktop, module: windows, verb: sideBySide }
    assert:
      - expr: '.data.windows == 2'
        check: Two windows are on the workspace
      - expr: '.data.tiled == true'
        check: Both are tiled
      - expr: '.data.focused == "right"'
        check: The focused terminal is the one on the right
```
