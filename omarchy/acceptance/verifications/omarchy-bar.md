---
aliases:
  verification:
    - "{persona} sees the Omarchy bar"
---

# The Omarchy bar is up

Omarchy's bar is a layer-shell surface with the namespace `omarchy-bar`,
anchored to the top edge of the screen.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: omarchy-bar
operations:
  - call: { surface: desktop, module: desktop, verb: bar }
    assert:
      - expr: '.data.present == true'
        check: The omarchy-bar layer is on screen
      - expr: '.data.top == 0'
        check: It sits at the top edge
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
