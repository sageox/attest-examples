---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the area \"{old_area}\" to \"{new_area}\""
---

# Business Action: Rename an area

The area page's menu > Edit, the new name (keeping the per-run tag), Update.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: areas-rename-an-area
operations:
  - call:
      surface: web
      module: areas
      verb: renameArea
    body:
      old: $OLD_AREA
      new: $NEW_AREA
    assert:
      - expr: '.data.renamed == true'
        check: Areas lists the area under its new name
```
