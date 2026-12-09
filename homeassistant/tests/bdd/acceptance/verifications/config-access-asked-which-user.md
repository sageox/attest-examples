---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be asked which user to sign in as, without a password"
---

# Verification: Asked which user

With two users, the trusted network does not pick one: the sign-in page
asks which user, with no password field.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-asked-which-user
operations:
  - call:
      surface: web
      module: config-access
      verb: afterLogOut
    assert:
      - expr: '.data.askedWhichUser == true'
        check: "Home Assistant asked which user, without a password"
```
