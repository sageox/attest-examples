---
aliases:
  primary:
    - "{persona} switches to workspace {workspace}"
---

# Switch to a workspace

Ada presses the keybinding for a numbered workspace.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: switch-workspace
operations:
  - call: { surface: desktop, module: windows, verb: switchWorkspace }
    body:
      workspace: $WORKSPACE
    assert:
      - expr: '.data.on == $WORKSPACE'
        check: Hyprland reports that workspace as active
```
