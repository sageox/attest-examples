---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the card \"{card}\""
---

# Business Action: Delete a card

While editing, points at the card so its menu shows, opens the menu and chooses Delete.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-delete-card
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: deleteCard
    body:
      card: $CARD
    assert:
      - expr: '.data.deleted == true'
        check: the card is gone from the view
```
