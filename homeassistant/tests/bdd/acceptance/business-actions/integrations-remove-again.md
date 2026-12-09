---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the integration \"{integration}\" again"
---

# Business Action: Remove the integration again

Its integration page, the entry's menu > Delete, confirmed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: integrations-remove-again
operations:
  - call:
      surface: web
      module: integrations
      verb: removeIntegration
    body:
      integration: $INTEGRATION
    assert:
      - expr: '.data.removed == true'
        check: the integration is no longer set up
```
