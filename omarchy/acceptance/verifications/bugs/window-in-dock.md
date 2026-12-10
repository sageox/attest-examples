---
aliases:
  verification:
    - "{persona}'s window is in the dock"
---

# The window is in the dock

Hyprland lists the window on the workspace Omarchy keeps minimized windows
on. `.data.place` says where the window is in words, so a failed check
names what Omarchy did instead.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: bug-window-in-dock
operations:
  - call: { surface: desktop, module: bug-desktop, verb: window }
    body:
      expected: in the dock
    assert:
      - expr: '.data.place == "in the dock"'
        check: Expected the window in the dock after "Minimize window to the dock"
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
