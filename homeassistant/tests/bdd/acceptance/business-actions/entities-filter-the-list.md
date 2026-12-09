---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} filters the entities list to the integration \"{integration}\" and the label \"{label_name}\""
---

# Business Action: Filter the entities list

Ticks the integration and the label (the scenario's own) in the filter pane, opening the pane if it is closed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-filter-the-list
operations:
  - call:
      surface: web
      module: entities
      verb: filterTo
    body:
      integration: $INTEGRATION
      label: $LABEL_NAME
    assert:
      - expr: '.data.filtered == true'
        check: both filters are applied
```
