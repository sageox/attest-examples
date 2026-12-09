---
doc-audience: human
status: validated
aliases:
  verification:
    - "a script using that token should be refused"
---

# Verification: A script with the token is refused

The same request answers 401 once the token is deleted.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: profile-script-with-the-token-refused
operations:
  - call:
      surface: web
      module: profile
      verb: scriptWithToken
    assert:
      - expr: '.data.refused == true'
        check: Home Assistant refused the deleted token
```
