---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} chooses the suggested card \"{card}\""
---

# Business Action: Choose a suggested card

Chooses one of the live previews; the card goes onto the dashboard.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-choose-suggested-card
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: chooseSuggestion
    body:
      card: $CARD
    assert:
      - expr: '.data.added == true'
        check: the chosen card was added
```
