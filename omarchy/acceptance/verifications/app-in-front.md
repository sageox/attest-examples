---
aliases:
  verification:
    - "{persona} has the \"{app}\" window in front"
---

# An app's window is in front

Hyprland reports a focused window titled as the app, it is the only window,
and the launcher is closed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: app-in-front
operations:
  - call: { surface: desktop, module: launcher, verb: front }
    assert:
      - expr: '.data.title == $APP'
        check: The focused window is the app's
      - expr: '.data.windows == 1'
        check: It is the only window
      - expr: '.data.launcherOpen == false'
        check: The app launcher is closed
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
