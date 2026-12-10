---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a Workday sensor where every day is a workday and holidays are excluded"
---

# Business Action: make workday

No country: only listed holidays exist.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-make-workday
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeWorkdaySensor
    assert:
      - expr: '.data.created == true'
        check: "the Workday sensor was not created"
```
