---
aliases:
  primary:
    - "{persona} works out \"{sum}\" in the Calculator"
---

# Work out a sum in the Calculator

Ada types the sum into the Calculator and presses Enter, then copies the
answer with Ctrl+C.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: bug-calculate
operations:
  - call: { surface: desktop, module: apps, verb: calculate }
    body:
      sum: $SUM
    assert:
      - expr: '.data.copied == true'
        check: Ada copied an answer
```
