---
doc-audience: human
status: validated
aliases:
  primary:
    - "the new person opens the Marketplace for the first time"
---

# Business Action: Open the Marketplace

Settings > Marketplace. The catalog comes from GitHub, so this needs outbound internet.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-open-the-marketplace
operations:
  - call:
      surface: web
      module: settings
      verb: openMarketplace
    assert:
      - expr: '.data.opened == true'
        check: the Marketplace opened from Settings
```
