---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} lists today as a company holiday"
---

# Business Action: list holiday

Add holidays in the sensor's options.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-list-holiday
operations:
  - call:
      surface: web
      module: helper-math
      verb: setCompanyHoliday
    body:
      listed: "true"
    assert:
      - expr: '.data.changed == true'
        check: "the holiday list did not save"
```
