---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a shortcut card that opens the {to} dashboard"
---

# Business Action: Add a shortcut card

Add card > By card > Shortcut, picks the dashboard it opens from the list, and saves the card.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-add-shortcut
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: addShortcutCard
    body:
      to: $TO
    assert:
      - expr: '.data.added == true'
        check: the shortcut card was saved
```
