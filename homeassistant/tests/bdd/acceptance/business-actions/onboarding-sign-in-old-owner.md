---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} signs in with the owner account from the old home"
---

# Business Action: Sign in with the old home's owner after a restore

Signs in to the restored install with the owner account of the home the
backup came from (the set-up instance's owner, generated per run). Only a
restore that brought the old home's accounts back lets it in.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: onboarding-sign-in-old-owner
operations:
  - call:
      surface: web
      module: onboarding
      verb: onNewInstall
    assert:
      - expr: '.data.onNewInstall == true'
        check: the sign-in happens on the new install, not on the old home
  - call:
      surface: web
      module: home
      verb: signIn
    assert:
      - expr: '.data.signedIn == true'
        check: the old home's owner account works on the restored install
```
