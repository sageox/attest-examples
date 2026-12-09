---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} tries to sign in with the old password"
---

# Business Action: Try to sign in with the old password

The sign-in form with the password this scenario changed away from.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: login-old-password
operations:
  - call:
      surface: web
      module: login
      verb: signInWithPassword
    body:
      persona: $PERSONA
      password: "old"
    assert:
      - expr: '.data.outcome != "nothing"'
        check: Home Assistant answered the sign-in
```
