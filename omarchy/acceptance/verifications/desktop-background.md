---
aliases:
  verification:
    - "{persona}'s desktop shows the background she picked"
---

# The desktop shows the picked background

Omarchy reports the background Ada picked in the switcher as current, and
the switcher is closed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: desktop-background
operations:
  - call: { surface: desktop, module: background, verb: current }
    body:
      background: $PICKED
    assert:
      - expr: '.data.current == $PICKED'
        check: Omarchy reports the picked background as current
      - expr: '.data.pickerOpen == false'
        check: The background switcher is closed
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
