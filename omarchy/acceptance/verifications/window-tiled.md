---
aliases:
  verification:
    - "{persona}'s window is back in its tile below the bar"
---

# The window is back in its tile

Hyprland no longer flags the focused window as full screen, the window is
tiled and not floating, and its frame starts below the bar again.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: window-tiled
operations:
  - call: { surface: desktop, module: windows, verb: focusedFrame }
    assert:
      - expr: '.data.fullScreen == false'
        check: Hyprland no longer flags the window as full screen
      - expr: '.data.floating == false'
        check: The window is tiled, not floating
      - expr: '.data.coversScreen == false'
        check: Its frame is smaller than the monitor's
      - expr: '.data.belowBar == true'
        check: It starts below the bar
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
