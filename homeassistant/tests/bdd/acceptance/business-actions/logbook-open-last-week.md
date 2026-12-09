---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Activity for the last 7 days"
---

# Business Action: Open the last 7 days of Activity

Opens Activity and picks Last 7 days in its date range.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logbook-open-last-week
operations:
  - call:
      surface: web
      module: logbook
      verb: openLastWeek
    assert:
      - expr: '.data.opened == true'
        check: Activity shows the last 7 days
```
