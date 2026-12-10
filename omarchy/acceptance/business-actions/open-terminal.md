---
aliases:
  primary:
    - "{persona} opens a terminal"
---

# Open a terminal

Ada presses Omarchy's terminal keybinding and a terminal window opens.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: open-terminal
operations:
  - call: { surface: desktop, module: terminal, verb: open }
    assert:
      - expr: '.data.opened == 1'
        check: One terminal window opened
      - expr: '.data.windows == 1'
        check: It is the only window
```
