---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has the trend \"{trend}\" on the reading \"{reading}\""
---

# Business Action: make trend

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-make-trend
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeTrend
    body:
      trend: $TREND
      reading: $READING
    assert:
      - expr: '.data.created == true'
        check: "the trend was not created"
```
