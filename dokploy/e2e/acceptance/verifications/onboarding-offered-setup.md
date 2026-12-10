---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be offered to set up the server"
---

# Verification: Offered to set up the server

The first screen of a never-set-up Dokploy is "Setup the server", the form
that creates the first admin.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: onboarding-offered-setup
operations:
  - call:
      surface: web
      module: onboarding
      verb: firstVisit
    assert:
      - expr: '.data.offersSetup == true'
        check: a new owner can tell how to start, without reading the docs
```
