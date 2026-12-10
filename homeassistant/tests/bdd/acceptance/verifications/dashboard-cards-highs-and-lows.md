---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the highs and lows for the coming days on the weather card"
---

# Verification: Highs and lows on the weather card

The weather card lists the coming days, each with a high and a low.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-highs-and-lows
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: highsAndLows
    assert:
      - expr: '.data.daily == true'
        check: the card shows the coming days
      - expr: '.data.allHaveBoth == true'
        check: every day shows both its high and its low
```
