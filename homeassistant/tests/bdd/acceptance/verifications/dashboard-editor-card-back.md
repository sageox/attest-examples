---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the card \"{card}\" back where it was"
---

# Verification: The card is back

Reads the dashboard as the editor shows it now.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-card-back
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: cardShownNow
    body:
      card: $CARD
    assert:
      - expr: '.data.shown == true'
        check: undo brought the card back
```
