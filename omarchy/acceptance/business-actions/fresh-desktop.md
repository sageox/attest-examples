---
aliases:
  fast:
    - "{persona} is at a fresh Omarchy desktop"
---

# A fresh Omarchy desktop

The VM has just booted to the desktop: a monitor is up and no window is open
yet, so whatever a scenario opens next is the only thing on screen.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fresh-desktop
operations:
  - call: { surface: desktop, module: desktop, verb: fresh }
    assert:
      - expr: '.data.monitorUp == true'
        check: Hyprland reports a monitor
      - expr: '.data.windows == 0'
        check: No window is open yet
```
