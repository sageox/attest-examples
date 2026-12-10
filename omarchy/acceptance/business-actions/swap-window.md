---
aliases:
  primary:
    - "{persona} swaps the focused window to the {direction}"
---

# Swap the focused window with its neighbour

Ada presses the keybinding that swaps the focused window with the one
beside it, to the left or to the right.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: swap-window
operations:
  - call: { surface: desktop, module: windows, verb: swap }
    body:
      direction: $DIRECTION
    assert:
      - expr: '.data.to == $DIRECTION'
        check: The focused window ended up on that side
      - expr: '.data.from != $DIRECTION'
        check: It was on the other side before
```
