---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see those updates grouped in one card for that integration"
---

# Verification: Grouped in one card

Updates shows a card titled with the integration (Demo) holding several of its updates.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: updates-grouped-in-one-card
operations:
  - call:
      surface: web
      module: updates
      verb: groupedCard
    assert:
      - expr: '.data.grouped == true'
        check: the integration's updates share one card
```
