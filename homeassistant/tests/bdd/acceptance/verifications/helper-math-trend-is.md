---
doc-audience: human
status: validated
aliases:
  verification:
    - "the trend \"{trend}\" should be {state}"
---

# Verification: trend is

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-trend-is
operations:
  - call:
      surface: web
      module: helper-math
      verb: trendIs
    body:
      trend: $TREND
      state: $STATE
    assert:
      - expr: '.data.matches == true'
        check: "the trend shows another state than the direction of the readings implies"
```
