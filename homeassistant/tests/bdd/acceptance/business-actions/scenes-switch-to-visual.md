---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the scene editor back to the visual editor"
---

# Business Action: Switch the scene editor back to visual

Editor menu > Edit in visual editor; the scene opens in Review Mode.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scenes-switch-to-visual
operations:
  - call:
      surface: web
      module: scenes
      verb: switchToVisual
    assert:
      - expr: '.data.visual == true'
        check: the scene shows in the visual editor
```
