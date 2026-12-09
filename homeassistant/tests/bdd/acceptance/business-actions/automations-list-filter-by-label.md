---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} filters the automation list by the label \"{label}\""
---

# Business Action: Filter the automation list by a label

Filters > Labels, then the label created in this scenario.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-list-filter-by-label
operations:
  - call:
      surface: web
      module: automations
      verb: filterBy
    body:
      kind: "label"
      clearFirst: "no"
    assert:
      - expr: '.data.filtered == true'
        check: the label filter was chosen
```
