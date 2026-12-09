---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the card \"{card}\" on the shared dashboard"
---

# Verification: The card does not show

The dashboard that is open does not show the card.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-view-card-hidden
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: noteShown
    body:
      card: $CARD
      expect: false
    assert:
      - expr: '.data.shown == false'
        check: a card not meant for this person, or not for now, stays hidden
```
