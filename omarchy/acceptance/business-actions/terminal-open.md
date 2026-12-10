---
aliases:
  fast:
    - "{persona} has a terminal open"
---

# A terminal is open

Ada has pressed the terminal keybinding and one terminal window is on her
desktop, focused. It shows the system summary (`fastfetch`), so the window is
easy to follow from one screenshot to the next.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: terminal-open
operations:
  - call: { surface: desktop, module: terminal, verb: open }
    assert:
      - expr: '.data.opened == 1'
        check: One terminal window opened
  - call: { surface: desktop, module: terminal, verb: run }
    body:
      command: fastfetch
    assert:
      - expr: '.data.typed == "fastfetch"'
        check: The terminal shows the system summary
```
