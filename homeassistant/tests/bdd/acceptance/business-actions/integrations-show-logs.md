---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} shows the logs for the integration \"{integration}\""
---

# Business Action: Show the integration's logs

The debug logging notice > Show logs: the live log dialog, waited for until it is live.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: integrations-show-logs
operations:
  - call:
      surface: web
      module: integrations
      verb: showLogs
    body:
      integration: $INTEGRATION
    assert:
      - expr: '.data.live == true'
        check: the log dialog is open and live
```
