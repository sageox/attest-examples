---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be warned that \"{repository}\" is still in use"
---

# Verification: Warned it is still in use

Home Assistant says the integration is still set up and that its setup runs on
the files the Marketplace installed, before anything is removed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: marketplace-warned-in-use
operations:
  - call:
      surface: web
      module: marketplace
      verb: warnedInUse
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.warned == true'
        check: Home Assistant warned that it is still set up
```
