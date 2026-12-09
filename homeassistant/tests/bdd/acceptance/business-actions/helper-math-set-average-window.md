---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the average \"{average}\" to its last {size} values"
---

# Business Action: set average window

The helper's options.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-set-average-window
operations:
  - call:
      surface: web
      module: helper-math
      verb: setAverageWindow
    body:
      average: $AVERAGE
      size: $SIZE
    assert:
      - expr: '.data.changed == true'
        check: "the window did not save"
```
