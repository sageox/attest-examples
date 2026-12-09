---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} groups the entities list by integration"
---

# Business Action: Group the entities list by integration

Group by > Integration.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-group-by-integration
operations:
  - call:
      surface: web
      module: entities
      verb: groupBy
    body:
      by: Integration
    assert:
      - expr: '.data.grouped == true'
        check: the list is grouped by integration
```
