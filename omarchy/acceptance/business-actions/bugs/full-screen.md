---
aliases:
  primary:
    - "{persona} puts the terminal in full screen"
---

# Make the window full screen

Ada presses the key Omarchy binds to "Full screen".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: bug-full-screen
operations:
  - call: { surface: desktop, module: bug-desktop, verb: fullScreen }
    assert:
      - expr: '.data.window == "full screen, tiled"'
        check: The window is full screen
```
