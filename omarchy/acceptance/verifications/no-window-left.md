---
aliases:
  verification:
    - "{persona} has no window left"
---

# No window is left

Hyprland lists no window, and the menu is closed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: no-window-left
operations:
  - call: { surface: desktop, module: desk, verb: noneLeft }
    assert:
      - expr: '.data.windows == 0'
        check: Hyprland lists no window
      - expr: '.data.menuOpen == false'
        check: The keybindings help is closed
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
