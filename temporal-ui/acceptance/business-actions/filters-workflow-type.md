---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} filters the list to the workflow type \"{type}\""
---

# Business Action: Filter the list to one workflow type

Adds a filter through Add Filter, as a person does: picks WorkflowType,
types the type, and clicks Apply. The filter joins any narrowing already
set, and the list's address takes it.

**Fails when:** the address never takes the filter.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: filters-workflow-type
operations:
  - call:
      surface: web
      module: filters
      verb: addFilter
    body:
      field: WorkflowType
      value: $TYPE
    assert:
      - expr: '.data.filtered == true'
        check: the list's address took the workflow type filter
```
