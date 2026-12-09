---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adjusts the total of the \"{statistic}\" statistic down by {amount} kilowatt hours"
---

# Business Action: Adjust a statistic's total down

Tools > Statistics, the statistic's Adjust sum, Outliers: its largest change,
set that much lower.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-data-adjust-total-down
operations:
  - call:
      surface: web
      module: tools-data
      verb: adjustTotal
    body:
      statistic: $STATISTIC
      by: $AMOUNT
      direction: down
    assert:
      - expr: '.data.adjusted == true'
        check: Home Assistant said the sum was adjusted
```
