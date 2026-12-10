---
doc-audience: human
status: validated
aliases:
  primary:
    - "the new person agrees to the risks"
---

# Business Action: Agree to the community notice

Ticks "I understand the risks and agree" and continues into the catalog.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-agree-to-marketplace-risks
operations:
  - call:
      surface: web
      module: settings
      verb: agreeToMarketplaceRisks
    assert:
      - expr: '.data.agreed == true'
        check: agreeing let them into the Marketplace catalog
```
