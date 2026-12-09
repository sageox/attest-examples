---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns off every card in the \"{section}\" section and saves"
---

# Business Action: energy-accounting-hide-section-cards

Every switch of the section that can be switched goes off, then Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accounting-hide-section-cards
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: customizeSection
    body:
      section: $SECTION
      visible: false
    assert:
      - expr: '.data.saved == true'
        check: the card selection was saved
      - expr: '.data.changed != 0'
        check: there was a card to switch off
```
