---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still see \"{repository}\" installed in the Marketplace"
---

# Verification: Still installed

The repository's status card does not say Not installed, and Home Assistant
still reports a version installed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: marketplace-still-installed
operations:
  - call:
      surface: web
      module: marketplace
      verb: stillInstalled
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.installed == true'
        check: the integration is still installed
```
