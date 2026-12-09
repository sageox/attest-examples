---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the log entry"
---

# Business Action: Open the log entry

Opens the entry this scenario logged from the list.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logs-open-the-log-entry
operations:
  - call:
      surface: web
      module: logs
      verb: openEntry
    assert:
      - expr: '.data.opened == true'
        check: the entry details opened
```
