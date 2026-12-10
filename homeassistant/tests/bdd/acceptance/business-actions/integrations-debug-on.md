---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has turned on debug logging for the integration \"{integration}\""
---

# Business Action: Debug logging on

The integration's page > menu > Enable debug logging; passes once the page shows the debug logging notice.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: integrations-debug-on
operations:
  - call:
      surface: web
      module: integrations
      verb: debugOn
    body:
      integration: $INTEGRATION
    assert:
      - expr: '.data.on == true'
        check: the page says debug logging is on
```
