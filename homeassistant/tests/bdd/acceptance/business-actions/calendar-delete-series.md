---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the event \"{event}\" for the whole series"
---

# Business Action: Delete a weekly event

Its first occurrence > Delete event > "This and all future events".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: calendar-delete-series
operations:
  - call:
      surface: web
      module: calendar
      verb: deleteSeries
    body:
      summary: $EVENT
    assert:
      - expr: '.data.deleted == true'
        check: Home Assistant deleted the series
```
