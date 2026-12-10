---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} narrows the automations list to the label \"{label_name}\""
---

# Business Action: Filter the automations list by label

Settings > Automations, then ticks the label in the filter pane.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: labels-filter-automations
operations:
  - call:
      surface: web
      module: labels
      verb: filterAutomationsByLabel
    body:
      label: $LABEL_NAME
    assert:
      - expr: '.data.filtered == true'
        check: the label filter is applied
```
