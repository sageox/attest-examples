---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be refused and stay on the sign-in page"
---

# Verification: Refused at the sign-in page

The sign-in page is still showing, with Home Assistant's error, and nobody is signed in.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: login-refused
operations:
  - call:
      surface: web
      module: login
      verb: refused
    assert:
      - expr: '.data.onSignIn == true'
        check: they are still on the sign-in page
      - expr: '.data.signedIn == false'
        check: Home Assistant did not open
      - expr: '.data.error != null'
        check: the sign-in page says what was wrong
```
