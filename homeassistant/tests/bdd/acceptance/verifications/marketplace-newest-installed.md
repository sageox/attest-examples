---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the newer version of \"{repository}\" installed in the Marketplace"
---

# Verification: The newer version is installed

Home Assistant reports the newest version installed, and the Marketplace no
longer offers an update for it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: marketplace-newest-installed
operations:
  - call:
      surface: web
      module: marketplace
      verb: newestInstalled
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.newest == true'
        check: the newest version is installed
      - expr: '.data.cardOffersUpdate == false'
        check: the Marketplace no longer offers an update
```
