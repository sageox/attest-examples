---
doc-audience: human
status: validated
aliases:
  verification:
    - "the card menu should offer \"{choice}\""
---

# Verification: The card's menu offers a choice

Reads the choices in the open card menu.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: harness-input-card-menu-offers
operations:
  - call:
      surface: web
      module: harness-input
      verb: cardMenuOffers
    body:
      choice: $CHOICE
    assert:
      - expr: '.data.offers == true'
        check: the menu offers what the person came for
```
