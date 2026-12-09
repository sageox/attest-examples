---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the label \"{label_name}\" to the selected entities"
---

# Business Action: Label the selected entities

The selection toolbar's Add label menu, then the label.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-label-selected
operations:
  - call:
      surface: web
      module: entities
      verb: labelSelected
    body:
      label: $LABEL_NAME
    assert:
      - expr: '.data.added == true'
        check: the label was chosen for the selection
```
