---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} types \"{text}\" in quick search and goes to Logs"
---

# Business Action: Go to the logs from quick search

Quick search, narrowed to Navigate (Commands lists actions only), then the
result "Logs".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: quick-search-go-to-logs
operations:
  - call:
      surface: web
      module: quick-search
      verb: goToLogsFromQuickSearch
    body:
      text: $TEXT
    assert:
      - expr: '.data.picked == true'
        check: quick search offered Logs for what was typed
```
