---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} makes the card in the section \"{section}\" wider"
---

# Business Action: Make a card wider

Opens the card's editor, and on its Layout tab stops using the recommended size and makes the card fill the section's width, then saves it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-make-card-wider
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: makeCardWider
    body:
      section: $SECTION
    assert:
      - expr: '.data.saved == true'
        check: the card was saved with its new size
```
