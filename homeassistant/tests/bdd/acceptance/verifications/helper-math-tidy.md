---
doc-audience: human
status: validated
aliases:
  verification:
    - "the helpers this scenario made should be cleared away"
---

# Verification: tidy

Deletes what the scenario made, and puts the demo lights' rooms and visibility back.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-tidy
operations:
  - call:
      surface: web
      module: helper-math
      verb: tidy
    assert:
      - expr: '.data.failed == ""'
        check: "something this scenario made could not be removed: it would leak into the next scenario"
```
