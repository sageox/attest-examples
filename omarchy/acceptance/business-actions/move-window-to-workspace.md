---
aliases:
  primary:
    - "{persona} moves the window to workspace {workspace}"
---

# Move the window to a workspace

Ada presses the keybinding that moves the focused window to a numbered
workspace. Omarchy takes her there with it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: move-window-to-workspace
operations:
  - call: { surface: desktop, module: windows, verb: sendToWorkspace }
    body:
      workspace: $WORKSPACE
    assert:
      - expr: '.data.windowOn == $WORKSPACE'
        check: Hyprland lists the window on that workspace
```
