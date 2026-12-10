---
aliases:
  primary:
    - "{persona} makes the window full screen"
    - "{persona} leaves full screen"
---

# Toggle full screen

Ada presses the full screen keybinding: once to give the focused window
the whole screen, again to put it back in its tile.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: toggle-full-screen
operations:
  - call: { surface: desktop, module: windows, verb: toggleFullScreen }
    assert:
      - expr: '.data.changed == true'
        check: Hyprland's full-screen flag for the window flipped
```
