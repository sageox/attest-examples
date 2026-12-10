---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} deletes the API key \"{key}\""
---

# Business Action: Delete an API key

Profile → API/CLI Keys: the key's delete button, Confirm, until its card is
gone.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-delete-api-key
operations:
  - call:
      surface: web
      module: team
      verb: deleteApiKey
    body:
      key: $KEY
    assert:
      - expr: '.data.deleted == true'
        check: the key's card is gone
```
