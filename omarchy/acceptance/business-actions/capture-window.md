---
aliases:
  primary:
    - "{persona} captures the window with the screenshot key"
---

# Capture a window with the screenshot key

Ada presses the screenshot keybinding, and in the capture overlay clicks
the window she wants a picture of.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: capture-window
operations:
  - call: { surface: desktop, module: capture, verb: captureWindow }
    assert:
      - expr: '.data.saved == 1'
        check: One new picture appeared in the screenshots folder
```
