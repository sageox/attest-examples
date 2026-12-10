---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} filters the script list by the label \"{label}\""
---

# Business Action: Filter the script list by a label

Scripts > Filters > Labels > the label, with the list's search cleared so only the filter decides what shows.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-filter-by-label
operations:
  - call:
      surface: web
      module: scripts
      verb: filterByLabel
    body:
      label: $LABEL
    assert:
      - expr: '.data.filtered == true'
        check: the list is filtered by the label
```
