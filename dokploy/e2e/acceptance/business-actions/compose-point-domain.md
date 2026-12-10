---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} points the domain \"{host}\" of \"{service}\" at the service \"{member}\" on port \"{port}\""
---

# Business Action: Point a compose domain at another service

Domains tab: the domain's edit button, a different service name typed in by
hand, the port, Update.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: compose-point-domain
operations:
  - call:
      surface: web
      module: compose
      verb: pointDomain
    body:
      service: $SERVICE
      host: $HOST
      member: $MEMBER
      port: $PORT
    assert:
      - expr: '.data.updated == true'
        check: Dokploy confirmed the change to the domain
```
