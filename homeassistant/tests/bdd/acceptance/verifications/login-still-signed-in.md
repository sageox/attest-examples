---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still be signed in after the reload"
    - "{persona} should still be signed in after the restart"
    - "{persona} should not be asked to sign in again"
---

# Verification: Still signed in

Reads the page in place, without navigating, so it follows a reload or a
restart: the person is inside Home Assistant as themselves, and the sign-in
form never appeared while the check watched.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: login-still-signed-in
operations:
  - call:
      surface: web
      module: login
      verb: stillSignedIn
    assert:
      - expr: '.data.signedIn == true'
        check: they are still inside Home Assistant, signed in
      - expr: '.data.askedToSignIn == false'
        check: Home Assistant never showed them the sign-in form
```
