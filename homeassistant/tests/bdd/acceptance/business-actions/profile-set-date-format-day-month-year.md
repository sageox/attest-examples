---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets their date format to day, month, year"
---

# Business Action: Set their date format to day, month, year

Profile > Localization > Date format: Day-Month-Year.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: profile-set-date-format-day-month-year
operations:
  - call:
      surface: web
      module: profile
      verb: setDateFormat
    body:
      format: "DMY"
    assert:
      - expr: '.data.set == true'
        check: Home Assistant applied the date format
```
