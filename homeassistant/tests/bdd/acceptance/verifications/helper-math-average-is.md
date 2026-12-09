---
doc-audience: human
status: validated
aliases:
  verification:
    - "the average \"{average}\" should be {value}"
---

# Verification: average is

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-average-is
operations:
  - call:
      surface: web
      module: helper-math
      verb: averageIs
    body:
      average: $AVERAGE
      value: $VALUE
    assert:
      - expr: '.data.matches == true'
        check: "the average differs from the mean of the values in its window"
```
