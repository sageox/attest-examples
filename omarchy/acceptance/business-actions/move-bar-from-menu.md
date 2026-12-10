---
aliases:
  primary:
    - "{persona} moves the bar to the bottom from the Omarchy menu"
---

# Move the bar to the bottom from the Omarchy menu

Ada opens the Omarchy menu and walks Appearance, Menu Bar, Position Bar to
Bottom Bar, typing each label and pressing Enter.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: move-bar-from-menu
operations:
  - call: { surface: desktop, module: menu, verb: choose }
    body:
      path: Appearance > Menu Bar > Position Bar > Bottom Bar
    assert:
      - expr: '.data.from == "top"'
        check: The bar was at the top before
      - expr: '.data.moved == true'
        check: The bar left the top edge
```
