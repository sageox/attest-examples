---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be asked to sign in again on her own laptop too"
---

# Verification: This device is asked to sign in again too

Watches the laptop the password was changed on. Home Assistant's question
says "all devices ... including this one", and it signs this one out too.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-asked-to-sign-in-laptop
operations:
  - call:
      surface: web
      module: config-access
      verb: askedToSignIn
    assert:
      - expr: '.data.askedToSignIn == true'
        check: the laptop shows the sign-in page as well
```
