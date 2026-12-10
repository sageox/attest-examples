---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} groups the automation list by category"
---

# Business Action: Group the automation list by category

Settings > Automations, searched for this scenario's automations, then Group by > Category.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-list-group-by-category
operations:
  - call:
      surface: web
      module: automations
      verb: groupBy
    body:
      by: "Category"
    assert:
      - expr: '.data.grouped == true'
        check: the list is grouped by category
```
