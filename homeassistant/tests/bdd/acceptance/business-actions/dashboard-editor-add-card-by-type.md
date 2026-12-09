---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a card by choosing the card type \"{type}\""
---

# Business Action: Add a card by its type

Add card > By card, the card type, then Save in the card editor.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-add-card-by-type
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: addCardByType
    body:
      type: $TYPE
    assert:
      - expr: '.data.added == true'
        check: the card of that type was saved
```
