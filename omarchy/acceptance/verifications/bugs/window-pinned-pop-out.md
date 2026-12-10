---
aliases:
  verification:
    - "{persona}'s window is a pinned pop-out, smaller than the screen"
---

# The window is a pinned pop-out

Hyprland lists the window as floating and pinned, not full screen, and
smaller than the monitor. `.data.window` says how the window is placed in
words, so a failed check names what Omarchy did instead.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: bug-window-pinned-pop-out
operations:
  - call: { surface: desktop, module: bug-desktop, verb: window }
    body:
      expected: pinned pop-out
    assert:
      - expr: '.data.window == "pinned pop-out"'
        check: Expected a floating, pinned window after "Pop window out"
      - expr: '.data.smallerThanScreen == true'
        check: Expected the popped-out window to be smaller than the screen
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
