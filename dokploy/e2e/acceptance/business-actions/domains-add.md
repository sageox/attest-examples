---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the domain \"{host}\" on port \"{port}\" to \"{service}\""
---

# Business Action: Add a domain

Domains tab: Add Domain, the host, the container port, Create. HTTP only:
HTTPS needs public DNS. `<name>.demo.test` becomes a run-unique sslip.io name
that resolves to this instance's Traefik.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: domains-add
operations:
  - call:
      surface: web
      module: domains
      verb: add
    body:
      service: $SERVICE
      host: $HOST
      port: $PORT
    assert:
      - expr: '.data.created == true'
        check: Dokploy confirmed the domain was created
      - expr: '.data.listed == true'
        check: the domain shows in the service's list
```
