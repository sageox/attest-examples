---
doc-audience: human
status: validated
aliases:
  verification:
    - "the dashboard should show the \"{first}\" card before the \"{second}\" card"
---

# Verification: Cards in the order the person arranged

Reads the cards on the dashboard showing now, in reading order (rows top to
bottom, then left to right), without navigating, so it follows a reload.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: harness-input-card-order
operations:
  - call:
      surface: web
      module: harness-input
      verb: cardOrder
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.inOrder == true'
        check: the card the person moved shows in front of the other
```
