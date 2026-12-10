---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the access token \"{token}\" in their list of tokens"
---

# Verification: The token is listed

Profile > Security lists the token by its name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: profile-access-token-listed
operations:
  - call:
      surface: web
      module: profile
      verb: tokenListed
    body:
      name: $TOKEN
    assert:
      - expr: '.data.listed == true'
        check: the token is listed
```
