---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the script editor back to the visual editor"
---

# Business Action: Switch the script editor back to visual

Editor menu > Edit in visual editor.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-switch-to-visual
operations:
  - call:
      surface: web
      module: scripts
      verb: switchToVisual
    assert:
      - expr: '.data.visual == true'
        check: the script shows in the visual editor
```
