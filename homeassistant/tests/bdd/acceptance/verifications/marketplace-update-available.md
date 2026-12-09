---
doc-audience: human
status: validated
aliases:
  verification:
    - "a newer version of \"{repository}\" should be available in the Marketplace"
---

# Verification: A newer version is available

The repository's status card in the Marketplace says an update is available.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: marketplace-update-available
operations:
  - call:
      surface: web
      module: marketplace
      verb: updateAvailable
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.updateAvailable == true'
        check: the Marketplace offers a newer version
```
