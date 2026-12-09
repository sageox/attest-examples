---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} signs in with their username and password"
---

# Business Action: Sign in with a username and password

The sign-in form, with this person's own username and password: the owner's
for Jordan, and for a scenario that made its own household account, that
account's. Proof is what Home Assistant does next: open the app, or ask for a
one-time code when two-factor authentication is on. A later step judges which.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: login-sign-in-with-password
operations:
  - call:
      surface: web
      module: login
      verb: signInWithPassword
    body:
      persona: $PERSONA
    assert:
      - expr: '.data.outcome != "refused"'
        check: Home Assistant accepted the username and password
      - expr: '.data.outcome != "nothing"'
        check: Home Assistant answered the sign-in at all
```
