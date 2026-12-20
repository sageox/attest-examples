---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} filters the list to the workflow ID \"{id}\""
---

# Business Action: Filter the list to one workflow ID

Adds a filter through Add Filter, as a person does: picks WorkflowId, types
the ID, and clicks Apply. The filter joins any narrowing already set, and
the list's address takes it.

**Fails when:** the address never takes the filter.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: filters-workflow-id
operations:
  - call:
      surface: web
      module: filters
      verb: addFilter
    body:
      field: WorkflowId
      value: $ID
    assert:
      - expr: '.data.filtered == true'
        check: the list's address took the workflow ID filter
```
