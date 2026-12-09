---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} filters the entities list by the label \"{label_name}\""
---

# Business Action: Filter the entities list by label

Settings > Entities, then ticks the label in the filter pane.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: labels-filter-entities
operations:
  - call:
      surface: web
      module: labels
      verb: filterEntitiesByLabel
    body:
      label: $LABEL_NAME
    assert:
      - expr: '.data.filtered == true'
        check: the label filter is applied
```
