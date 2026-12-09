---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be asked for a username and password, with signing in from the home network offered as another way"
---

# Verification: Asked for a password, the home network offered

The sign-in page shows the username and password form first; Trusted
Networks is only one of the other ways to log in.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-asked-password-home-offered
operations:
  - call:
      surface: web
      module: config-access
      verb: afterLogOut
    assert:
      - expr: '.data.askedForPassword == true'
        check: "Home Assistant asked for a username and password"
      - expr: '.data.offersHomeNetwork == true'
        check: "signing in from the trusted network is offered as another way"
```
