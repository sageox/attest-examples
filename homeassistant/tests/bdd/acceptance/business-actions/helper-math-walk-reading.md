---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves the reading \"{reading}\" through {values}"
---

# Business Action: walk reading

Several values in order, each fully taken in before the next.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-walk-reading
operations:
  - call:
      surface: web
      module: helper-math
      verb: walkReading
    body:
      reading: $READING
      values: $VALUES
    assert:
      - expr: '.data.moved == true'
        check: "a value in the walk was never taken in"
```
