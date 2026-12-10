---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a generated domain on port \"{port}\" to \"{service}\""
---

# Business Action: Add a generated domain

Domains tab: Add Domain, the generate button beside the host, the container
port, Create. Dokploy picks the host.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: domains-add-generated
operations:
  - call:
      surface: web
      module: domains
      verb: addGenerated
    body:
      service: $SERVICE
      port: $PORT
    assert:
      - expr: '.data.created == true'
        check: Dokploy confirmed the generated domain was created
```
