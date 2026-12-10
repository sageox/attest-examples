---
aliases:
  fast:
    - "{persona} has one tiled terminal open"
---

# A terminal is open

Ada presses Omarchy's Terminal key at the fresh desktop. The terminal is the
only window and takes its tile.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: bug-terminal-open
operations:
  - call: { surface: desktop, module: bug-desktop, verb: openTerminal }
    assert:
      - expr: '.data.windows == 1'
        check: The terminal is the only window
      - expr: '.data.window == "tiled"'
        check: The terminal is tiled
```
