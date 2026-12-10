---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should still be signed in on the kitchen tablet"
---

# Verification: The tablet is still signed in

Loads Home Assistant again on the tablet: still inside, as the account,
with no sign-in page.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-tablet-still-signed-in
operations:
  - call:
      surface: web
      module: config-access
      verb: stillSignedInAfterReload
    assert:
      - expr: '.data.signedIn == true'
        check: the tablet is still signed in
      - expr: '.data.onSignIn == false'
        check: the tablet was not sent to the sign-in page
```
