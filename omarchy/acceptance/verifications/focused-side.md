---
aliases:
  verification:
    - "{persona}'s focused window is on the {side}"
---

# The focused window is on one side

Two tiled windows share the workspace, and Hyprland places the focused one
on the named half.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: focused-side
operations:
  - call: { surface: desktop, module: windows, verb: sideBySide }
    assert:
      - expr: '.data.focused == $SIDE'
        check: The focused window is on that side
      - expr: '.data.windows == 2'
        check: Two windows are on the workspace
      - expr: '.data.tiled == true'
        check: Both are tiled
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
