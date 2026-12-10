---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the latest deployment of \"{service}\""
---

# Business Action: Open the newest deployment

Deployments tab: View on the first row, which Dokploy keeps for the newest.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: observability-open-latest-deployment
operations:
  - call:
      surface: web
      module: observability
      verb: openLatest
    body:
      service: $SERVICE
    assert:
      - expr: '.data.opened == true'
        check: the deployment's log opened
```
