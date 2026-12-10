---
aliases:
  verification:
    - "{persona} is on workspace {workspace} with {count} window"
    - "{persona} is on workspace {workspace} with {count} windows"
---

# Ada is on a workspace

Hyprland reports the workspace as active, with that many windows on it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: on-workspace
operations:
  - call: { surface: desktop, module: windows, verb: workspace }
    assert:
      - expr: '.data.on == $WORKSPACE'
        check: Hyprland reports that workspace as active
      - expr: '.data.windows == $COUNT'
        check: It holds that many windows
      - expr: '.data.captured == true'
        check: A screenshot of the workspace was kept
```
