---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the automation editor back to the visual editor"
---

# Business Action: Switch the editor back to visual

Editor menu > "Edit in visual editor".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-switch-editor-back-to-visual
operations:
  - call:
      surface: web
      module: automations
      verb: switchToVisual
    assert:
      - expr: '.data.visual == true'
        check: the visual editor is showing again
```
