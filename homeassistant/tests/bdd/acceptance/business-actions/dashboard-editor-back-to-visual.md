---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the dashboard editor back to the visual editor"
---

# Business Action: Back to the visual editor

Saves the YAML and closes the Raw configuration editor.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-back-to-visual
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: backToVisual
    assert:
      - expr: '.data.back == true'
        check: the editor saved the YAML and went back to the cards
```
