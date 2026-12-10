---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the host of the domain \"{host}\" of \"{service}\" to \"{new_host}\""
---

# Business Action: Change a domain's host

The domain's card: edit, wait for the form to load the domain, the new host,
Update. The port stays as it was.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: domains-change-host
operations:
  - call:
      surface: web
      module: domains
      verb: changeHost
    body:
      service: $SERVICE
      host: $HOST
      newHost: $NEW_HOST
    assert:
      - expr: '.data.updated == true'
        check: Dokploy confirmed the domain was updated
      - expr: '.data.listed == true'
        check: the new host shows in the service's list
```
