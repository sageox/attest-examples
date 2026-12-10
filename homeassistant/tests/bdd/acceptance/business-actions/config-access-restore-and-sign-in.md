---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} restores it on the new hardware"
---

# Business Action: Restore and sign in again

The uploaded backup's page > Restore Home Assistant, confirmed; after it
starts again, the old home's owner signs in if asked (the restored accounts
never saw this browser).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-restore-and-sign-in
operations:
  - call:
      surface: web
      module: config-access
      verb: restoreAndSignIn
    assert:
      - expr: '.data.restored == true'
        check: "Home Assistant came back after the restore"
      - expr: '.data.signedIn == true'
        check: "the owner is signed in"
```
