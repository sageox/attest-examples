---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns debug logging for the integration \"{integration}\" off again"
---

# Business Action: Debug logging off

The integration's page, the debug logging notice's Disable; Home Assistant then downloads the full log, or says it cannot.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: integrations-debug-off
operations:
  - call:
      surface: web
      module: integrations
      verb: debugOff
    body:
      integration: $INTEGRATION
    assert:
      - expr: '.data.off == true'
        check: the page no longer says debug logging is on
```
