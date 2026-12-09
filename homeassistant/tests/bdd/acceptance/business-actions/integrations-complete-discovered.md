---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} completes the setup steps of the discovered \"{integration}\""
---

# Business Action: Finish setting up a discovered device

Submits each step the setup asks for, then Finish.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: integrations-complete-discovered
operations:
  - call:
      surface: web
      module: integrations
      verb: completeDiscovered
    body:
      integration: $INTEGRATION
    assert:
      - expr: '.data.created == true'
        check: Home Assistant set the integration up
```
