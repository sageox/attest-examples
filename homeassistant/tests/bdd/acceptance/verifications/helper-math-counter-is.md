---
doc-audience: human
status: validated
aliases:
  verification:
    - "the counter \"{counter}\" should be {value}"
---

# Verification: counter is

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-counter-is
operations:
  - call:
      surface: web
      module: helper-math
      verb: counterIs
    body:
      counter: $COUNTER
      value: $VALUE
    assert:
      - expr: '.data.matches == true'
        check: "the counter shows another value"
```
