---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the total of the \"{statistic}\" statistic back up by {amount} kilowatt hours"
---

# Business Action: Put a statistic's total back

The same change, set back to what it was before this scenario lowered it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-data-adjust-total-up
operations:
  - call:
      surface: web
      module: tools-data
      verb: adjustTotal
    body:
      statistic: $STATISTIC
      by: $AMOUNT
      direction: up
    assert:
      - expr: '.data.adjusted == true'
        check: Home Assistant said the sum was adjusted
```
