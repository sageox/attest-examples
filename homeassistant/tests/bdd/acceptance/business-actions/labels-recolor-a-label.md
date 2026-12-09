---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the color of the label \"{label_name}\" to \"{color}\""
---

# Business Action: Change a label's color

Opens the label in Labels, picks the new color, and saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: labels-recolor-a-label
operations:
  - call:
      surface: web
      module: labels
      verb: recolorLabel
    body:
      label: $LABEL_NAME
      color: $COLOR
    assert:
      - expr: '.data.saved == true'
        check: the change was saved
```
