---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} groups the script list by category"
---

# Business Action: Group the script list by category

Scripts > Group by > Category.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-group-by-category
operations:
  - call:
      surface: web
      module: scripts
      verb: groupByCategory
    assert:
      - expr: '.data.grouped == true'
        check: the list shows category headings
```
