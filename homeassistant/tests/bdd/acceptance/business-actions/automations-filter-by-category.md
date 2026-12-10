---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} filters the automation list by that category"
---

# Business Action: Filter the automation list by category

Settings > Automations > Filters > Categories, then the category created in this scenario.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-filter-by-category
operations:
  - call:
      surface: web
      module: automations
      verb: filterByCategory
    assert:
      - expr: '.data.filtered == true'
        check: the category filter was chosen
```
