---
aliases:
  primary:
    - "{persona} turns on the square single-window layout"
---

# Turn on the square single-window layout

Ada presses the single-window aspect shortcut. Hyprland reports the new layout ratio.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: bug-square-single-window
operations:
  - call: { surface: desktop, module: quake, verb: square }
    assert:
      - expr: '.data.ratio == "1:1"'
        check: The square single-window layout is enabled
```
