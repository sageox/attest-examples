---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns Invert on for the trend \"{trend}\""
---

# Business Action: invert trend

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-invert-trend
operations:
  - call:
      surface: web
      module: helper-math
      verb: setTrendInverted
    body:
      trend: $TREND
      inverted: "true"
    assert:
      - expr: '.data.changed == true'
        check: "the option did not save"
```
