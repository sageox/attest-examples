---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} is signed in to a new household account named \"{account_name}\" on her laptop"
---

# Business Action: Signed in to a new household account, sign-in handed to the tablet

Casey is one shared account, so the scenario makes its own (login.ts:
the owner adds it in this browser, signs out, the member signs in). The
account's sign-in is then exported privately for the kitchen tablet's
browser, so it never enters a report.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-casey-new-account-shared
operations:
  - call:
      surface: web
      module: login
      verb: signInAsNewHouseholdMember
    body:
      name: $ACCOUNT_NAME
    assert:
      - expr: '.data.created == true'
        check: the administrator added the household account
      - expr: '.data.signedIn == true'
        check: the new member signed in with it
      - expr: '.data.isAdmin == false'
        check: the new account has no admin rights
  - call:
      surface: web
      module: config-access
      verb: shareSignIn
    assert:
      - expr: '.data.shared == true'
        check: the sign-in was handed over
    exports:
      ACCOUNT_USERNAME: { private: accountUsername }
      ACCOUNT_PASSWORD: { private: accountPassword }
```
