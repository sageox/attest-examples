---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the label \"{old_label}\" to \"{new_label}\""
---

# Business Action: Rename a label

Opens the label in Labels, types the new name (keeping the per-run tag), and saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: labels-rename-a-label
operations:
  - call:
      surface: web
      module: labels
      verb: renameLabel
    body:
      old: $OLD_LABEL
      new: $NEW_LABEL
    assert:
      - expr: '.data.renamed == true'
        check: Labels lists the label under its new name
```
