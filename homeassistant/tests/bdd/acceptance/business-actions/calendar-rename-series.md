---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the event \"{from}\" to \"{to}\" for the whole series"
---

# Business Action: Rename a weekly event

Its first occurrence > Edit event > the new name (tagged per run) > Save event > "This and all future events".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: calendar-rename-series
operations:
  - call:
      surface: web
      module: calendar
      verb: renameSeries
    body:
      from: $FROM
      to: $TO
    assert:
      - expr: '.data.renamed == true'
        check: Home Assistant renamed the series
```
