---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a long-lived access token named \"{token}\""
---

# Business Action: Create a long-lived access token

Profile > Security > Long-lived access tokens > Create token. The name gets a per-run tag; the token, shown once, is held only as a private value.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: profile-create-access-token
operations:
  - call:
      surface: web
      module: profile
      verb: createToken
    body:
      name: $TOKEN
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the token
```
