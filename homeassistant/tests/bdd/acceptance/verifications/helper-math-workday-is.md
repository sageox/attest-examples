---
doc-audience: human
status: validated
aliases:
  verification:
    - "the Workday sensor should be {state}"
---

# Verification: workday is

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-workday-is
operations:
  - call:
      surface: web
      module: helper-math
      verb: workdayIs
    body:
      state: $STATE
    assert:
      - expr: '.data.matches == true'
        check: "the sensor shows another state than the holiday list implies"
```
