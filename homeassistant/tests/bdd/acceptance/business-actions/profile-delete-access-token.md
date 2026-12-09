---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the access token \"{token}\""
---

# Business Action: Delete the token

That token's delete button, confirmed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: profile-delete-access-token
operations:
  - call:
      surface: web
      module: profile
      verb: deleteToken
    body:
      name: $TOKEN
    assert:
      - expr: '.data.deleted == true'
        check: the token is no longer listed
```
