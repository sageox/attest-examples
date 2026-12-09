---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should still be signed in on her laptop"
---

# Verification: This device is still signed in

Loads Home Assistant again on the laptop: deleting another device's
sign-in leaves this one alone.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-laptop-still-signed-in
operations:
  - call:
      surface: web
      module: config-access
      verb: stillSignedInAfterReload
    assert:
      - expr: '.data.signedIn == true'
        check: the laptop is still signed in
      - expr: '.data.onSignIn == false'
        check: the laptop was not sent to the sign-in page
```
