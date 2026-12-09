---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} is signed in to a new household account named \"{account_name}\""
---

# Business Action: Signed in to a new household account

Casey is one shared account, so a scenario that changes a member's own
password, two-factor, language or landing dashboard gets a household account
of its own. An administrator adds it in this browser the way an owner does
(Settings > People > Add person, allowed to sign in, not an administrator,
with a generated password registered private), signs out, and the new
member signs in. The display name gets a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: login-new-household-account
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
```
