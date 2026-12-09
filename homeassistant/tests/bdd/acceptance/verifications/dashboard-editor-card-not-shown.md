---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the card \"{card}\" on the dashboard \"{title}\""
---

# Verification: The card is not on the dashboard

Reads the dashboard as the editor shows it now.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-card-not-shown
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: cardShownNow
    body:
      card: $CARD
    assert:
      - expr: '.data.shown == false'
        check: the deleted card is gone from the dashboard
```
