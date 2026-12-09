---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves the card"
---

# Business Action: Save the card

Save in the card editor.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-save-card
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: saveCard
    assert:
      - expr: '.data.saved == true'
        check: the card editor saved and closed
```
