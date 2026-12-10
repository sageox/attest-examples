---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the card \"{card}\" in the visual editor"
---

# Verification: The card is in the visual editor

The dashboard editor draws the card by its name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-card-in-visual-editor
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: cardInEditor
    body:
      card: $CARD
    assert:
      - expr: '.data.shown == true'
        check: the card shows in the visual editor
```
