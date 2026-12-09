---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} resets the counter \"{counter}\""
---

# Business Action: reset counter

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-reset-counter
operations:
  - call:
      surface: web
      module: helper-math
      verb: resetCounter
    body:
      counter: $COUNTER
    assert:
      - expr: '.data.reset == true'
        check: "the counter was not reset"
```
