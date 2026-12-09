---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the logs"
---

# Business Action: Open the logs

Settings > System > Logs.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logs-open-the-logs
operations:
  - call:
      surface: web
      module: logs
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: the logs opened
```
