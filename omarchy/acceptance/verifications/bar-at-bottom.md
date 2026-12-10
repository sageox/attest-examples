---
aliases:
  verification:
    - "{persona}'s bar is at the bottom of the screen"
---

# The bar is at the bottom

Hyprland places the omarchy-bar layer against the bottom edge of the monitor,
and the menu is closed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: bar-at-bottom
operations:
  - call: { surface: desktop, module: menu, verb: bar }
    assert:
      - expr: '.data.edge == "bottom"'
        check: The bar layer ends at the bottom edge of the screen
      - expr: '.data.menuOpen == false'
        check: The Omarchy menu is closed
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
