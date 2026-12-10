---
aliases:
  verification:
    - "{persona}'s Calculator answers \"{answer}\""
---

# The Calculator answers

The answer Ada copied from the Calculator is exactly the expected one. The
screenshot shows the Calculator's display.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: bug-calculator-answers
operations:
  - call: { surface: desktop, module: apps, verb: answer }
    assert:
      - expr: '.data.answer == $ANSWER'
        check: Expected the Calculator to answer the sum exactly
      - expr: '.data.captured == true'
        check: A screenshot of the Calculator was kept
```
