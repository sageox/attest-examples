---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns every card in the \"{section}\" section back on and saves"
---

# Business Action: energy-accounting-show-section-cards

Every switch of the section goes on, then Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accounting-show-section-cards
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: customizeSection
    body:
      section: $SECTION
      visible: true
    assert:
      - expr: '.data.saved == true'
        check: the card selection was saved
      - expr: '.data.changed != 0'
        check: there was a card to switch back on
```
