---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{amount}\" {unit} used yesterday on the card"
---

# Verification: Yesterday's use on the card

Opens the dashboard the scenario made and reads the number its statistic
card shows, compared as a number (the locale may add separators).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: common-yesterday-shown
operations:
  - call:
      surface: web
      module: fixture
      verb: yesterdayShown
    body:
      amount: $AMOUNT
      unit: $UNIT
    assert:
      - expr: '.data.amountMatches == true'
        check: the card shows the amount the meter used yesterday
      - expr: '.data.unitMatches == true'
        check: the card shows the meter's unit
```
