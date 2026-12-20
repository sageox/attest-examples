---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} filters the list to workflow IDs starting with \"{prefix}\""
---

# Business Action: Filter the list to workflow IDs with a prefix

Adds a filter through Add Filter, as a person does: picks WorkflowId, switches
the operator to "Starts with", types the prefix, and clicks Apply. The filter
joins any narrowing already set, and the list's address takes it as a
`STARTS_WITH` clause.

**Fails when:** the address never takes the filter, or takes it as an exact
match.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: filters-workflow-id-prefix
operations:
  - call:
      surface: web
      module: filters
      verb: addFilter
    body:
      field: WorkflowId
      operator: "Starts with"
      value: $PREFIX
    assert:
      - expr: '.data.filtered == true'
        check: the list's address took the workflow ID prefix filter
```
