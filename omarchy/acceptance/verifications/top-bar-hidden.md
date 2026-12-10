---
aliases:
  verification:
    - "{persona}'s top bar is hidden"
---

# The top bar is hidden

Omarchy keeps the hidden bar as a layer above the top edge of the screen,
and the tiled window has moved up into the strip the bar reserved.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: top-bar-hidden
operations:
  - call: { surface: desktop, module: top-bar, verb: hidden }
    assert:
      - expr: '.data.offScreen == true'
        check: The bar's layer is above the top edge of the screen
      - expr: '.data.windowTookItsSpace == true'
        check: The window starts inside the strip the bar reserved
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
