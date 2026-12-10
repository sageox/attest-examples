---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still be able to sign in from outside the home network"
---

# Verification: The owner still gets in from outside

The owner has no such limit: at the same outside address, Jordan signs in and reaches the dashboard as the administrator. Proves the outside address works, so the user's refusal is the limit, not a broken proxy.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: users-owner-from-outside
operations:
  - call:
      surface: web
      module: users
      verb: ownerFromOutside
    assert:
      - expr: '.data.signedIn == true'
        check: the owner reached the dashboard from outside the home
      - expr: '.data.atOutsideAddress == true'
        check: the dashboard opened at the outside address, not at home
      - expr: '.data.isAdmin == true'
        check: Home Assistant signed in the owner, an administrator
```
