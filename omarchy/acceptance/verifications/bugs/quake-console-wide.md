---
aliases:
  verification:
    - "{persona}'s Quake console is twice as wide as it is tall"
---

# The Quake console keeps its wide panel

On this landscape desktop the console has room for its full 2:1 panel. Hyprland reports the size of its only tiled window.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: bug-quake-console-wide
operations:
  - call: { surface: desktop, module: quake, verb: measure }
    assert:
      - expr: '.data.files == true'
        check: Files is the only tile in the visible console
      - expr: '.data.captured == true'
        check: A screenshot shows the reopened panel
      - expr: '.data.ratio == "2:1"'
        check: Expected the Quake console to stay twice as wide as it is tall
```
