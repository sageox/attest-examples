---
aliases:
  verification:
    - "{persona}'s window fills the whole screen"
---

# The window fills the whole screen

Hyprland flags the focused window as full screen and gives it the monitor's
whole frame, bar included.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: window-full-screen
operations:
  - call: { surface: desktop, module: windows, verb: focusedFrame }
    assert:
      - expr: '.data.fullScreen == true'
        check: Hyprland flags the window as full screen
      - expr: '.data.coversScreen == true'
        check: Its frame is the monitor's
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
