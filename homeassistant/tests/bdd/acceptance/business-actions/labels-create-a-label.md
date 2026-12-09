---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a label named \"{label_name}\" with the color \"{color}\""
---

# Business Action: Create a label with a color

Settings > Areas, labels & zones > Labels > Create label: the name (plus a per-run tag) and a color from the picker.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: labels-create-a-label
operations:
  - call:
      surface: web
      module: labels
      verb: createLabel
    body:
      name: $LABEL_NAME
      color: $COLOR
    assert:
      - expr: '.data.created == true'
        check: the new label is listed in Labels
```
