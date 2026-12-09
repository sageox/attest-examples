---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see a message in place of the missing custom card \"{card}\""
---

# Verification: A message where the missing card was

Home Assistant's error card stands where the custom card was, and the card's
code is no longer loaded.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-resources-missing-card-message
operations:
  - call:
      surface: web
      module: dashboard-resources
      verb: missingCardMessage
    body:
      card: $CARD
    assert:
      - expr: '.data.shown == true'
        check: the dashboard says the card is missing instead of failing silently
      - expr: '.data.saysError == true'
        check: the message tells the person something is wrong with that card
      - expr: '.data.cardLoaded == false'
        check: the removed resource no longer loads the card
```
