---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} fixes the statistics issue for \"{sensor}\""
---

# Business Action: Fix a statistics issue

The row's Fix issue, then Delete: for statistics of an entity with no state,
Home Assistant's fix is to delete them.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-data-fix-statistic-issue
operations:
  - call:
      surface: web
      module: tools-data
      verb: fixStatisticIssue
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.fixed == true'
        check: Home Assistant applied the fix
```
