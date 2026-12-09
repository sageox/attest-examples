---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} groups Statistics by issue"
---

# Business Action: Group Statistics by issue

Statistics > Group by > Issue: one group per kind of issue, so the ones with
problems stand apart.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-data-group-statistics-by-issue
operations:
  - call:
      surface: web
      module: tools-data
      verb: groupStatisticsByIssue
    assert:
      - expr: '.data.grouped == true'
        check: the list is grouped by issue
```
