---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still see the card \"{card}\" in the visual editor"
---

# Verification: The other card is still in the visual editor

Nothing else was lost on the way from YAML back to the cards.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-card-still-in-visual-editor
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: cardInEditor
    body:
      card: $CARD
    assert:
      - expr: '.data.shown == true'
        check: the card the owner did not touch is still there
```
