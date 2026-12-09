---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has the counter \"{counter}\" starting at {initial}, stepping by {step}, stopping at {max}, and {restore} its value across restarts"
---

# Business Action: make counter

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-make-counter
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeCounter
    body:
      counter: $COUNTER
      initial: $INITIAL
      step: $STEP
      max: $MAX
      restore: $RESTORE
    assert:
      - expr: '.data.created == true'
        check: "the counter did not start at its initial value"
```
