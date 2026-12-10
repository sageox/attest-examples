---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has the average \"{average}\" of the reading \"{reading}\" over its last {size} values"
---

# Business Action: make average

Create helper > Statistics, mean, sampling size.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-make-average
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeAverage
    body:
      average: $AVERAGE
      reading: $READING
      size: $SIZE
    assert:
      - expr: '.data.created == true'
        check: "the average was not created"
```
