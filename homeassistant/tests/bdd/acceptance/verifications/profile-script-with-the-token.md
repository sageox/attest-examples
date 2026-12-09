---
doc-audience: human
status: validated
aliases:
  verification:
    - "a script using that token should be able to reach Home Assistant"
---

# Verification: A script with the token

A request a script would make, `GET /api/` with the token, answers 200.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: profile-script-with-the-token
operations:
  - call:
      surface: web
      module: profile
      verb: scriptWithToken
    assert:
      - expr: '.data.reached == true'
        check: Home Assistant accepted the token
```
