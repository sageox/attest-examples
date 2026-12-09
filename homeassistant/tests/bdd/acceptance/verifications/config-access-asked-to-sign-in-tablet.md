---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be asked to sign in again on the kitchen tablet"
---

# Verification: The tablet is asked to sign in again

Watches the tablet without touching it: Home Assistant closes a signed-out
device's connection, and its page turns into the sign-in page by itself.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-asked-to-sign-in-tablet
operations:
  - call:
      surface: web
      module: config-access
      verb: askedToSignIn
    assert:
      - expr: '.data.askedToSignIn == true'
        check: "the tablet shows the sign-in page: its session ended"
```
