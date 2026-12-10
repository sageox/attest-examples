---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} tries to sign in with a wrong password"
---

# Business Action: Try to sign in with a wrong password

The sign-in form with this person's username and a password that is not theirs.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: login-wrong-password
operations:
  - call:
      surface: web
      module: login
      verb: signInWithPassword
    body:
      persona: $PERSONA
      password: "wrong"
    assert:
      - expr: '.data.outcome != "nothing"'
        check: Home Assistant answered the sign-in at all
```
