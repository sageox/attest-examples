---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} clears the logs"
---

# Business Action: Clear the logs

The Clear button under the logs list.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logs-clear-the-logs
operations:
  - call:
      surface: web
      module: logs
      verb: clear
    assert:
      - expr: '.data.cleared == true'
        check: the list refreshed after Clear
```
