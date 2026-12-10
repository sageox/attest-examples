---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} searches the logs for \"{text}\""
---

# Business Action: Search the logs

Types into Search logs.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logs-search-the-logs
operations:
  - call:
      surface: web
      module: logs
      verb: search
    body:
      text: $TEXT
    assert:
      - expr: '.data.searched == true'
        check: the search was typed
```
