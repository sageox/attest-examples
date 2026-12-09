---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a distribution card for the power of \"{first}\", \"{second}\" and \"{third}\""
---

# Business Action: Add a distribution card

Add card > By card > Distribution, lists the sensors in the card's code editor and saves the card.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-add-distribution
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: addDistributionCard
    body:
      names:
        - $FIRST
        - $SECOND
        - $THIRD
    assert:
      - expr: '.data.added == true'
        check: the distribution card was saved
```
