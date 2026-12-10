---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} is using the kitchen tablet, signed in to that account"
---

# Business Action: The kitchen tablet signed in to the account

A second browser, the household's kitchen tablet, signs in to the same
account with the sign-in the laptop step handed over.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-tablet-signed-in
operations:
  - call:
      surface: web
      module: config-access
      verb: signInOnTablet
    body:
      username: $ACCOUNT_USERNAME
      password: $ACCOUNT_PASSWORD
    assert:
      - expr: '.data.signedIn == true'
        check: the tablet is signed in to the account
```
