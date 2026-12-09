---
doc-audience: human
status: validated
aliases:
  verification:
    - "the new person should be able to open the \"{project}\" project and see who made it, the Home Assistant version it needs, its downloads and stars, and an Install button"
---

# Verification: A project page helps decide before installing

Searches the catalog and opens the project. Its page says it is made by the community and not reviewed by Home Assistant, names the minimum Home Assistant version, shows downloads and GitHub stars, and offers Install. Nothing is installed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-marketplace-project
operations:
  - call:
      surface: web
      module: settings
      verb: openMarketplaceProject
    body:
      name: $PROJECT
    assert:
      - expr: '.data.opened == true'
        check: the project page opened from the catalog
      - expr: '.data.madeByCommunity == true'
        check: the page says who made it and that Home Assistant did not review it
      - expr: '.data.versionShown == true'
        check: the page names the Home Assistant version it needs
      - expr: '.data.downloadsShown == true'
        check: the page shows how often it was downloaded
      - expr: '.data.starsShown == true'
        check: the page shows its stars on GitHub
      - expr: '.data.installAvailable == true'
        check: an administrator who agreed can install it
```
