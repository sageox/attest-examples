---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} tries to sign in with the correct password"
---

# Business Action: Try the correct password

The person's own username and password, in the sign-in form still on screen:
loading the page again is already refused once they are banned.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: login-correct-password-on-the-form
operations:
  - call:
      surface: web
      module: login
      verb: correctPasswordRefused
    assert:
      - expr: '.data.signedIn == false'
        check: the correct password did not get them in
```
