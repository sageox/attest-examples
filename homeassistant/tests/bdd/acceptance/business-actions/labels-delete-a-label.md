---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the label \"{label_name}\""
---

# Business Action: Delete a label

Opens the label in Labels, Delete, and confirms.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: labels-delete-a-label
operations:
  - call:
      surface: web
      module: labels
      verb: deleteLabel
    body:
      label: $LABEL_NAME
    assert:
      - expr: '.data.confirmed == true'
        check: the person confirmed the deletion
```
