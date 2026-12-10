---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds {times} to the counter \"{counter}\""
---

# Business Action: count

Increments, one at a time.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-count
operations:
  - call:
      surface: web
      module: helper-math
      verb: countCounter
    body:
      counter: $COUNTER
      times: $TIMES
    assert:
      - expr: '.data.counted == true'
        check: "the counter was not incremented"
```
