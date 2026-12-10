---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the domain \"{host}\" from \"{service}\""
---

# Business Action: Delete a domain

The domain's card: delete, Confirm.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: domains-delete
operations:
  - call:
      surface: web
      module: domains
      verb: remove
    body:
      service: $SERVICE
      host: $HOST
    assert:
      - expr: '.data.deleted == true'
        check: Dokploy confirmed the domain was deleted
```
