---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the card \"{card}\" on the shared dashboard"
---

# Verification: The card shows

The dashboard that is open shows the card (waiting for it, live).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-view-card-shown
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: noteShown
    body:
      card: $CARD
      expect: true
    assert:
      - expr: '.data.shown == true'
        check: the card meant for this person, or this moment, shows
```
