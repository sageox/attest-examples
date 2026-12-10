---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should find the card \"{card}\" switched off and unavailable in Customize cards"
---

# Verification: energy-accounting-customize-unavailable

The card needs a source that is not configured, so its switch is off and cannot be turned on.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-customize-unavailable
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: customizeShows
    body:
      card: $CARD
      unavailable: true
    assert:
      - expr: '.data.matches == true'
        check: a card with no matching source could be turned on
```
