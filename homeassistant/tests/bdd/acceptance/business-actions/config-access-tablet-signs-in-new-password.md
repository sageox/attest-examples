---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} signs the kitchen tablet in to that account with the new password"
---

# Business Action: The kitchen tablet signs in with the new password

The tablet signs in again, with the password the last change set.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-tablet-signs-in-new-password
operations:
  - call:
      surface: web
      module: config-access
      verb: signInOnTablet
    body:
      username: $ACCOUNT_USERNAME
      password: $NEW_PASSWORD
    assert:
      - expr: '.data.signedIn == true'
        check: the tablet is signed in with the new password
```
