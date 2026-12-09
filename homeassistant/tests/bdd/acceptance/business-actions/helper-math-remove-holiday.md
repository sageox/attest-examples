---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes today from the company holidays"
---

# Business Action: remove holiday

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-remove-holiday
operations:
  - call:
      surface: web
      module: helper-math
      verb: setCompanyHoliday
    body:
      listed: "false"
    assert:
      - expr: '.data.changed == true'
        check: "the holiday list did not save"
```
