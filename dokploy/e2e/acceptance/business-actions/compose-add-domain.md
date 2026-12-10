---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} adds the domain \"{host}\" on port \"{port}\" to the service \"{member}\" of \"{service}\""
---

# Business Action: Add a domain for one service of a compose

Domains tab, Add Domain: the service name typed in by hand (Dokploy lists
the services only from the last deploy), the host and the container port,
Create. `<name>.demo.test` maps to a run-unique sslip.io name on this
instance.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: compose-add-domain
operations:
  - call:
      surface: web
      module: compose
      verb: addDomain
    body:
      service: $SERVICE
      host: $HOST
      member: $MEMBER
      port: $PORT
    assert:
      - expr: '.data.created == true'
        check: Dokploy confirmed the domain
      - expr: '.data.listed == true'
        check: the new domain shows on the Domains tab
```
